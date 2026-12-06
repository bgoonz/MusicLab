# Tab Riff Trainer

The Tab Riff Trainer needs more work before it returns to the public catalog. Leave `ENABLE_TAB_RIFF_TRAINER` off in [templates/feature-flags.ts](../../templates/feature-flags.ts). The flag applies when building the app and both generators, and the production app and Worker need to be rebuilt if it changes. The template and existing library data stay available for development and later restoration.

Before re-enabling, test the setup and first Practice run with guitarists, including picking a riff, tapping a bar to loop it, and adjusting the tempo. Verify tab editing, saved riffs, playback and speed changes on a phone and a desktop. Try original Guitar Pro, MusicXML and text tab files with techniques and multiple parts, and check that the selected bars play and loop correctly. Run the trainer browser tests with the flag enabled before publishing or featuring it.
