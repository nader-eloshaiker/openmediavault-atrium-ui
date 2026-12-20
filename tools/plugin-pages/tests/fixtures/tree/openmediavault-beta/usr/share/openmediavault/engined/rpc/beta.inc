<?php
class OMVRpcServiceBeta extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Beta";
	}

	public function initialize() {
		$this->registerMethod("getItemList");
		$this->registerMethod("getItem");
		$this->registerMethod("setItem");
		$this->registerMethod("deleteItem");
		$this->registerMethod("getInfo");
	}

	public function getItemList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.getlist");
		return [];
	}

	public function getItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.objectuuid");
		return [];
	}

	public function setItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.beta.setitem");
		return $params;
	}

	public function deleteItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.objectuuid");
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.beta.item", $params['uuid']);
		$this->forgetItem($object);
		$db->delete($object);
	}

	private function forgetItem($object) {
	}

	public function getInfo($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return "";
	}
}
