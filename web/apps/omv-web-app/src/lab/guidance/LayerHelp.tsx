// SPDX-License-Identifier: GPL-3.0-or-later
// Layer G3 (rethink P.3, 3.8), help when asked: "Which should I choose?" under a choice, which opens
// its answer in place. It never opens by itself and never fades. The (?) and the glossary term are
// retired (style guide 5.3, 2026-12-24): a setting's explanation is a note. Development only (UI-11).
import {
  Field,
  FieldControl,
  FieldHint,
  FieldLabel,
  HelpDisclosure,
  RadioGroupField,
  RadioOption,
} from "@atrium-ui/react-ui-components";
import { useState } from "react";
import { Region, Specimen } from "./Region.tsx";

export function LayerHelp() {
  const [how, setHow] = useState("smb");
  return (
    <Region
      title="Help when asked"
      what="Which choice to make, what a setting is and what a technical term means are answered when the person asks, and nothing here opens by itself or fades."
      tipsOff="Show tips does not change it: the question stays, and its answer opens only when pressed."
    >
      <div className="g-row">
        <Specimen title="A choice">
          <div className="g-choice">
            <RadioGroupField
              legend="How will computers reach it?"
              value={how}
              onValueChange={setHow}
            >
              <RadioOption
                value="smb"
                label="Windows and Mac"
                hint="Every computer in the house can open it."
              />
              <RadioOption
                value="nfs"
                label="Linux and media players"
                hint="For Linux computers and TV boxes that ask for NFS."
              />
            </RadioGroupField>
            <HelpDisclosure question="Which should I choose?">
              <p>
                Choose Windows and Mac unless a device asks for NFS. Windows,
                Mac, phones and most TV boxes open it.
              </p>
              <p>
                Linux and media players suits Linux computers and players such
                as Kodi set up for NFS. You can turn on both later on the
                folder's page.
              </p>
            </HelpDisclosure>
          </div>
        </Specimen>
        <Specimen title="A setting and a term">
          <div className="g-term-specimen">
            <Field className="g-field">
              <FieldLabel>Workgroup</FieldLabel>
              <FieldControl width="name" defaultValue="WORKGROUP" />
              <FieldHint>
                The name Windows computers use to find each other on a home
                network. Windows uses WORKGROUP unless someone changed it, so
                most homes keep it.
              </FieldHint>
            </Field>
            <p className="g-specimen-line">
              Windows and Mac sharing (SMB) is on for the whole NAS.
            </p>
          </div>
        </Specimen>
      </div>
    </Region>
  );
}
