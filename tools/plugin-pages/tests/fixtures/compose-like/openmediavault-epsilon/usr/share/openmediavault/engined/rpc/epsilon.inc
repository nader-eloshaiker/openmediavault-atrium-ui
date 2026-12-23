<?php
class OMVRpcServiceEpsilon extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Epsilon";
	}

	public function initialize() {
		$this->registerMethod("getStackListBg");
		$this->registerMethod("getStack");
		$this->registerMethod("setStack");
		$this->registerMethod("deleteStack");
		$this->registerMethod("doFindFreePorts");
		$this->registerMethod("doCommandList");
		$this->registerMethod("doImportFolder");
		$this->registerMethod("doPull");
		$this->registerMethod("doContainerCommand");
		$this->registerMethod("restartEngine");
		$this->registerMethod("clearCacheFiles");
		$this->registerMethod("doTag");
	}

	public function getStackListBg($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->callMethodBg("getStackList", $params, $context);
	}

	public function getStack($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$result = [];
		$result['maintenance'] = $result['backup'] || $result['prune'];
		return $result;
	}

	public function setStack($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		// A list of the job's options: 'prune' here is a setting's name, not a command.
		$options = ['backup', 'update', 'prune'];
		$db = \OMV\Config\Database::getInstance();
		return $db->set($options);
	}

	public function deleteStack($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		unlink($params['path']);
	}

	public function doFindFreePorts($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) {
			return "";
		});
	}

	public function doCommandList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) use ($params) {
			$cmd = new \OMV\System\Process(['docker', 'compose', $params['command']]);
			return "";
		});
	}

	public function doImportFolder($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) {
			return "";
		});
	}

	public function doPull($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) {
			$cmd = new \OMV\System\Process(['docker', 'image', 'prune', '-f']);
			return "";
		});
	}

	public function doContainerCommand($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) use ($params) {
			$cmd = new \OMV\System\Process(['docker', 'container', $params['command'], $params['command2'], $params['id']]);
			return "";
		});
	}

	public function restartEngine($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$systemCtl = new \OMV\System\SystemCtl("docker");
		$systemCtl->restart();
	}

	public function clearCacheFiles($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->clearCache('all');
	}

	public function doTag($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) use ($params) {
			$cmd = new \OMV\System\Process(['docker', 'tag', $params['src'], $params['tgt']]);
			return "";
		});
	}
}

// Register the RPC service.
$rpcServiceMgr = &\OMV\Rpc\ServiceMgr::getInstance();
$rpcServiceMgr->registerService(new OMVRpcServiceEpsilon());
