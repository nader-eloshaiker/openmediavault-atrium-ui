// SPDX-License-Identifier: GPL-3.0-or-later
// The mock: development and test code only (UI-11).
export {
  MOCK_TRACE,
  createRpcHandlers,
  exampleNames,
  replyOf,
  type Answer,
  type Answers,
  type ExampleName,
  type FixedAnswer,
  type OperationId,
} from "./handlers.ts";
// The plugin index, for the mock's own index and the tests (plugin contracts, section 8).
export {
  PLUGIN_INDEX_PATH,
  checkPluginIndex,
  forgetPluginIndex,
} from "../transport/plugins.ts";
