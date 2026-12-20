<?php
// A synthetic core: two services, as the tests need them.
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
	}

	public function enumerateAllUsers($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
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
