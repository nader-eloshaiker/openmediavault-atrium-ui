<?php
class OMVRpcServiceDelta extends \OMV\Rpc\ServiceAbstract {
	public function getName() {
		return "Delta";
	}

	public function initialize() {
		$this->registerMethod("getList");
		$this->registerMethod("describe");
		$this->registerMethod("view");
		$this->registerMethod("exportMap");
	}

	public function getList($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.delta.getlist");
		return [];
	}

	public function describe($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.delta.describe");
		return "";
	}

	public function view($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		$this->validateMethodParams($params, "rpc.delta.describe");
		return ["manifest" => ""];
	}

	public function exportMap($params, $context) {
		$this->validateMethodContext($context, ["role" => OMV_ROLE_ADMINISTRATOR]);
		return ["text" => ""];
	}
}

// Register the RPC service.
$rpcServiceMgr = &\OMV\Rpc\ServiceMgr::getInstance();
$rpcServiceMgr->registerService(new OMVRpcServiceDelta());
