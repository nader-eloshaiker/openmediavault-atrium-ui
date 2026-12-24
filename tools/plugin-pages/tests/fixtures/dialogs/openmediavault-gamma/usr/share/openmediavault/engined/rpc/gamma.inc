<?php
class OMVRpcServiceGamma extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Gamma";
	}

	public function initialize() {
		$this->registerMethod("getItemList");
		$this->registerMethod("getChoices");
		$this->registerMethod("getEventList");
		$this->registerMethod("setItem");
		$this->registerMethod("importItems");
		$this->registerMethod("renameItem");
		$this->registerMethod("restoreItem");
		$this->registerMethod("pullBg");
		$this->registerMethod("getSettings");
		$this->registerMethod("setSettings");
	}

	public function getItemList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.common.getlist");
		return [];
	}

	public function getEventList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}

	public function getChoices($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}

	public function setItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.gamma.setitem");
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.gamma.item", $params['uuid']);
		$object->setAssoc($params);
		$db->set($object);
		return $object->getAssoc();
	}

	// Checks no datamodel: its request is what the pages send.
	public function importItems($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.gamma");
		$object->set("map", $params['text']);
		$db->set($object);
	}

	public function renameItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$db = \OMV\Config\Database::getInstance();
		$object = $db->get("conf.service.gamma.item", $params['uuid']);
		$object->set("name", $params['name']);
		$db->set($object);
	}

	public function restoreItem($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$cmd = new \OMV\System\Process("gamma-restore", $params['uuid'], $params['point']);
		$cmd->execute();
	}

	public function pullBg($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return $this->execBgProc(function($bgStatusFilename, $bgOutputFilename) use ($params) {
			$cmd = new \OMV\System\Process("gamma-pull", $params['source']);
			$cmd->execute();
		});
	}

	public function getSettings($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}

	public function setSettings($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return [];
	}
}
