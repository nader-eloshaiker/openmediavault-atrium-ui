<?php
// A synthetic core: the services the tests need.
class OMVRpcServiceShareMgmt extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "ShareMgmt";
	}

	public function initialize() {
		$this->registerMethod("enumerateSharedFolders");
	}

	public function enumerateSharedFolders($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}
}

class OMVRpcServiceUserMgmt extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "UserMgmt";
	}

	public function initialize() {
		$this->registerMethod("enumerateAllUsers");
		$this->registerMethod("enumerateAllGroups");
	}

	public function enumerateAllGroups($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}

	public function enumerateAllUsers($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}
}

class OMVRpcServiceFolderBrowser extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "FolderBrowser";
	}

	public function initialize() {
		$this->registerMethod("get");
	}

	public function get($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.folderbrowser.get");
		return [];
	}
}

class OMVRpcServiceConfig extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Config";
	}

	public function initialize() {
		$this->registerMethod("applyChanges");
	}

	public function applyChanges($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
	}
}
