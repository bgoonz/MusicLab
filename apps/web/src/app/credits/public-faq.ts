export const ABOUT_FAQ = {
  cost: {
    question: "Is Practice Lab Music free?",
    answer:
      "The built-in practice tools are free to play without an account. An account comes with free AI tool builds: sign in with Google to get them, while the shared free budget lasts. Without an account you can always build with your own OpenRouter key. Signed-in musicians can buy optional credits for more hosted AI.",
  },
  data: {
    question: "Where is my practice data kept?",
    answer:
      "As a guest, your saved tools, lessons and routines stay in this browser. Sign in with Google to sync your practice data across devices. Prompts and lesson text you choose to send to AI go to OpenRouter or Anthropic and the selected model. If you ask Song Studio to separate the instruments, write each one apart or write a piano more accurately, that recording is sent to our processing service for that one job. The service deletes it when the job is done. Modal, the company whose computers it runs on, can hold a copy of the song and the result for up to 7 days.",
  },
};

export const GUIDES_FAQ = [
  {
    question: "How do I turn lesson notes into a practice routine?",
    answer:
      "Add a lesson, paste your notes or transcript, and select Clean up with AI to create a practice plan. Select Make a practice routine to turn the plan into timed drills you can schedule on the calendar.",
    slug: "lessons-to-routines",
    label: "Turn a lesson into a routine",
  },
  {
    question: "Can AI build a custom metronome drill?",
    answer:
      "Yes. Describe the drill in the Library, such as a metronome at 80 BPM that plays for two bars and goes silent for two bars. Select Build tool, then try it in the Workshop and ask for any changes you need.",
    slug: "build-a-tool",
    label: "Build a practice tool",
  },
];
