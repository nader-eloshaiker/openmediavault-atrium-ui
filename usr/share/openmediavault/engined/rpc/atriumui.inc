<?php

/**
 * This file is part of openmediavault-atrium-ui.
 * SPDX-License-Identifier: GPL-3.0-or-later
 *
 * openmediavault-atrium-ui is free software: you can redistribute it and/or modify it under the
 * terms of the GNU General Public License as published by the Free Software Foundation, either
 * version 3 of the License, or any later version.
 *
 * openmediavault-atrium-ui is distributed in the hope that it will be useful, but WITHOUT ANY
 * WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR
 * PURPOSE. See the GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License along with
 * openmediavault-atrium-ui. If not, see <https://www.gnu.org/licenses/>.
 */

namespace Engined\Rpc;

/**
 * Atrium UI's own RPC service: a plugin's page setup, for the Page setup page (decision D14,
 * docs/design/plugin-contracts.md section 8.1). Administrators only. Every method runs the plugin
 * pages tool, which works offline, checks what it is given and answers in JSON; this service adds
 * nothing to what the tool decides. The browser cannot write the corrections itself, so this is
 * the one place where Atrium UI writes on the NAS.
 */
class AtriumUi extends \OMV\Rpc\ServiceAbstract
{
    /** The plugin pages tool (tools/plugin-pages), installed by this package. */
    private const TOOL = "/usr/sbin/omv-atrium-ui-plugins";

    /** The largest page setup the tool reads (fragment.SIZE_LIMIT), in bytes. */
    private const MAX_PAGE_SETUP_BYTES = 262144;

    public function getName()
    {
        return "AtriumUi";
    }

    public function initialize()
    {
        $this->registerMethod("getPageSetup");
        $this->registerMethod("setPageSetupCorrections");
        $this->registerMethod("resetPageSetupCorrections");
        $this->registerMethod("getPageSetupStatus");
    }

    /**
     * The plugin's page setup in effect: every call and page with the source of each value, and
     * the full page setup that the page exports.
     * @param params An array containing the following fields:
     *   \em package The plugin's package name.
     * @param context The context of the caller.
     * @return The tool's answer.
     */
    public function getPageSetup($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        $this->validateMethodParams($params, "rpc.atriumui.getpagesetup");
        $package = $this->installedPlugin($params['package']);
        return $this->runTool(["page-setup", $package, "--json"]);
    }

    /**
     * Check a page setup as the plugin's corrections, keep it and publish the plugin again. A
     * refusal is an answer, not an error: it carries the reasons in words.
     * @param params An array containing the following fields:
     *   \em package The plugin's package name.
     *   \em corrections The page setup, in the page setup format.
     * @param context The context of the caller.
     * @return The tool's answer.
     */
    public function setPageSetupCorrections($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        $this->validateMethodParams($params, "rpc.atriumui.setpagesetupcorrections");
        $package = $this->installedPlugin($params['package']);
        $data = json_encode($params['corrections'],
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if (false === $data) {
            throw new \OMV\Exception("The page setup cannot be read.");
        }
        if (strlen($data) > self::MAX_PAGE_SETUP_BYTES) {
            throw new \OMV\Exception("The page setup is larger than 256 KiB.");
        }
        // The tool reads the page setup from a file that only root can read; its path is the
        // only thing on the command line, so nothing the caller sent reaches a shell.
        $file = tempnam(sys_get_temp_dir(), "atrium-ui-page-setup-");
        if (false === $file) {
            throw new \OMV\Exception("No temporary file for the page setup.");
        }
        try {
            chmod($file, 0600);
            if (false === file_put_contents($file, $data)) {
                throw new \OMV\Exception("The page setup cannot be written.");
            }
            return $this->runTool(["set-corrections", $package, $file, "--json"]);
        } finally {
            unlink($file);
        }
    }

    /**
     * Remove the plugin's corrections and publish it again.
     * @param params An array containing the following fields:
     *   \em package The plugin's package name.
     * @param context The context of the caller.
     * @return The tool's answer.
     */
    public function resetPageSetupCorrections($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        $this->validateMethodParams($params, "rpc.atriumui.resetpagesetupcorrections");
        $package = $this->installedPlugin($params['package']);
        return $this->runTool(["reset-corrections", $package, "--json"]);
    }

    /**
     * What the tool's status prints, for every installed plugin.
     * @param params The method parameters (none).
     * @param context The context of the caller.
     * @return The tool's answer.
     */
    public function getPageSetupStatus($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        return $this->runTool(["status", "--json"]);
    }

    /**
     * The package name, once it names an installed package. The datamodel's pattern has already
     * held (letters, digits and + . - after "openmediavault-", no slash); the tool checks again
     * that it is a plugin.
     */
    private function installedPlugin($package)
    {
        if (!file_exists(sprintf("/var/lib/dpkg/info/%s.list", $package))) {
            throw new \OMV\Exception("The plugin '%s' is not installed.", $package);
        }
        return $package;
    }

    /**
     * Run the tool with these arguments, each one escaped, and return its JSON answer.
     */
    private function runTool(array $args)
    {
        $cmdArgs = [escapeshellarg(self::TOOL)];
        foreach ($args as $arg) {
            $cmdArgs[] = escapeshellarg($arg);
        }
        $cmd = new \OMV\System\Process($cmdArgs);
        $cmd->setQuiet(true);
        $output = [];
        $exitStatus = 0;
        $cmd->execute($output, $exitStatus);
        if (0 !== $exitStatus) {
            throw new \OMV\Exception(
                "The page setup tool failed (exit status %d).", $exitStatus);
        }
        $answer = json_decode(implode("\n", $output), true);
        if (!is_array($answer)) {
            throw new \OMV\Exception("The page setup tool gave no answer.");
        }
        return $answer;
    }
}
