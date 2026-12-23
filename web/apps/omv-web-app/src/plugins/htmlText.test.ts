// SPDX-License-Identifier: GPL-3.0-or-later
import { describe, expect, it } from "vitest";
import { htmlLines } from "./htmlText.ts";

describe("htmlLines", () => {
  it.each([
    ["one line", "web", ["web"]],
    [
      "a line for each break",
      "8080:80/tcp<br/>8443:443/tcp",
      ["8080:80/tcp", "8443:443/tcp"],
    ],
    [
      "a link's words, without its address",
      '<a href="http://192.0.2.10:8080" target="_blank">8080:80/tcp</a>',
      ["8080:80/tcp"],
    ],
    [
      "character references",
      "Tom &amp; Jerry &lt;b&gt; &#39;x&#39; &#x263A;",
      ["Tom & Jerry <b> 'x' \u263a"],
    ],
    ["a script with its content", "a<script>alert(1)</script>b", ["ab"]],
    ["a comment", "a<!-- hidden -->b", ["ab"]],
    ["a lone less-than sign", "1 < 2", ["1 < 2"]],
    ["blocks as lines", "<div>one</div><div>two</div>", ["one", "two"]],
    ["empty lines and spaces", "<br><br>  a   b  <br>", ["a b"]],
    ["a value that is not text", 42, ["42"]],
    ["nothing", null, []],
    ["a control character from a reference", "a&#1;b", ["ab"]],
  ])("%s", (_name, value, lines) => {
    expect(htmlLines(value)).toEqual(lines);
  });

  it.each([
    "<scr<script></script>ipt>alert(1)</scr<b></b>ipt>",
    "<<script>script>alert(1)<</script>/script>",
    "<a<!-- x -->href=x>y</a>",
    "<img src=x onerror=alert(1)",
  ])("leaves no tag opener in %s", (value) => {
    for (const line of htmlLines(value)) {
      expect(line).not.toMatch(/<[A-Za-z/!?]/u);
    }
  });

  it("gives markup from a reference as its characters, never as a tag", () => {
    expect(htmlLines("&lt;img src=x onerror=alert(1)&gt;")).toEqual([
      "<img src=x onerror=alert(1)>",
    ]);
  });
});
