<?php
/**
 * A synthetic plugin service. This comment says "rm -rf" and wipefs, which must not count.
 */
class OMVRpcServiceAlpha extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Alpha";
	}

	public function initialize() {
		$this->registerMethod("getSettings");
		$this->registerMethod("setSettings");
		$this->registerMethod("getJobList");
		$this->registerMethod("deleteJob");
		$this->registerMethod("runJob");
		$this->registerMethod("getVolumeList");
		$this->registerMethod("deleteVolume");
		$this->registerMethod("getStats");
	}

	public function getSettings($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$db = \OMV\Config\Database::getInstance();
		return $db->getAssoc("conf.service.alpha");
	}

	public function setSettings($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.alpha.setsettings");
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.alpha");
		$object->setAssoc($params);
		$db->set($object);
		return $object->getAssoc();
	}

	public function getJobList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.getlist");
		return [];
	}

	// Removes only the job's settings.
	public function deleteJob($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.objectuuid");
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.alpha.job", $params['uuid']);
		$db->delete($object);
		return $object->getAssoc();
	}

	public function runJob($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.objectuuid");
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) use ($params) {
			$cmd = new \OMV\System\Process("alpha-run", $params['uuid']);
			$cmd->execute();
		});
	}

	public function getVolumeList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.getlist");
		return [];
	}

	public function deleteVolume($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.objectuuid");
		$cmd = new \OMV\System\Process("rm", "-rf", "/srv/alpha/" . $params['uuid']);
		$cmd->execute();
	}

	public function getStats($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR | OMV_ROLE_USER]);
		return "";
	}
}
