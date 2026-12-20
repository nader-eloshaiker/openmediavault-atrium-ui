# SPDX-License-Identifier: GPL-3.0-or-later
"""omv-atrium-ui-plugins: builds Atrium UI's plugin index from each plugin's own configuration.

The design is docs/design/plugin-contracts.md. Users see the words "page setup"; the code keeps
"contract" and "fragment".
"""

# The tool's own version, which a fragment's `atriumUi.min` is compared with.
VERSION = "8.0.0"

# The version of the index format (plugin-index.schema.json) and of the fragment format
# (page-setup.schema.json). A reader refuses a version it does not know.
INDEX_FORMAT = 1
FRAGMENT_FORMAT = 1
