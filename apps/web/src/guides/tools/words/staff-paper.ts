import type { ToolGuide } from "../types";

export default {
  intro:
    "This tool makes blank staff paper, also called manuscript paper, and saves it as a PDF to print. You choose the staves, the clef, the size and the bar lines, and the preview shows the page as it will print. This guide explains each setting and how to keep the printer from changing the size.",
  start: {
    title: "How to make and print staff paper",
    steps: [
      "Under **Paper**, choose what you write for: single staves, piano, guitar with tab, tab alone, or drums.",
      "Choose a **Clef**, or leave it at **None** for plain staves.",
      "Set the **Staff size** and the **Page size**. The preview changes at once.",
      "Add a title, bar lines, or lines for a name and date if you want them.",
      "Press **Save PDF**.",
      "Open the PDF and print it at actual size, or 100%. Turn off any choice such as “fit to page”.",
    ],
    after: [
      "On a phone, the choices are in the Settings panel. The page and **Save PDF** stay on the screen.",
    ],
  },
  controls: [
    {
      title: "The staves",
      items: [
        {
          name: "Paper",
          text: "**Single staves** suit most instruments and voices. **Piano (grand staff)** joins two staves with a brace. **Guitar staff and tab** puts six tab lines under each staff. There is also **Guitar tab (6 lines)**, **Bass tab (4 lines)**, **Drum kit (5 lines)** and **Percussion (1 line)**.",
          settings: ["paper"],
        },
        {
          name: "Clef",
          text: "For single staves: **Treble**, **Bass**, **Alto**, **Tenor**, or **Treble 8vb**, the treble clef with a small 8 that guitar and tenor voice use. **None** leaves the staff empty, so you can write any clef by hand.",
          settings: ["clef"],
        },
        {
          name: "Print clefs",
          text: "Takes the place of **Clef** on the other papers. Turn it off for staves without clefs, or tab without the letters TAB.",
          settings: ["clefs"],
        },
        {
          name: "Staves per page",
          text: "**Auto** picks a number that leaves comfortable room between the staves. The list has only the numbers that fit, up to 20. Fewer staves leave more room for lyrics, chord names or notes far above the staff.",
          settings: ["staves"],
        },
        {
          name: "Staff size",
          text: "From the bottom line to the top one, a five-line staff is about 8 mm tall in **Small**, 10 mm in **Medium** and 13 mm in **Large**. Large is good for young players and big handwriting. Tab lines are further apart, so numbers fit on them.",
          settings: ["size"],
        },
      ],
    },
    {
      title: "The page",
      items: [
        {
          name: "Page size",
          text: "**Letter** or **A4**. Choose the paper that is in your printer. The tool starts with the size it expects from your browser's language.",
          settings: ["page"],
        },
        {
          name: "Orientation",
          text: "**Portrait** is taller than wide. **Landscape** gives longer lines and fewer staves, which helps when a bar has many notes.",
          settings: ["orientation"],
        },
        {
          name: "Title",
          text: "Up to 80 characters, printed in the middle at the top of every page. A long title gets smaller so it fits on one line.",
          settings: ["title"],
        },
        {
          name: "Pages",
          text: "From 1 to 20 copies of the same page in one PDF.",
          settings: ["pages"],
        },
        {
          name: "Bar lines",
          text: "**None**, or 1 to 6 or 8 bars on each line. All the bars on a line are equally wide.",
          settings: ["bars"],
        },
        {
          name: "Name and date lines at the top",
          text: "Adds a line for a name and one for the date, for homework and tests.",
          settings: ["nameDate"],
        },
      ],
    },
    {
      title: "Checking and saving",
      items: [
        {
          name: "The preview",
          unnamed: true,
          text: "Shows one page, with the number of staves, pages and the paper size written under it. Its lines may look thicker than they print, so that you can see them on a small screen.",
        },
        {
          name: "Save PDF",
          text: "Makes the file. It is named after your title, or after the paper if there is no title.",
        },
      ],
    },
  ],
  practice: {
    title: "Two ways to use it for practice",
    body: [
      { h2: "Write down a tune by ear" },
      "Choose **Single staves**, the clef you read best, and **4 bars a line** under **Bar lines**. Two lines now hold an eight-bar phrase. Sing a short tune you know, find its first note on your instrument, and write four bars. Do the rhythm first with small marks above the staff, then the pitches. Play what you wrote and correct it.",
      { h2: "Write out the chords of a key" },
      "Choose **Piano (grand staff)** and **8 bars a line**. Write the scale in the bass staff, one note in each bar, and build a three-note chord on each one in the treble. The eighth bar is for the home chord again. Check your spelling with the [theory calculator](/guides/music-theory-calculator-guide).",
    ],
  },
  questions: [
    {
      q: "Why did my staff paper print too small?",
      a: "The printer shrank the page to fit. In the print window, set the scale to 100% or “actual size”. Also check that the page size here matches the paper you print on. To test it, measure a medium five-line staff: it should be about 1 cm tall.",
    },
    {
      q: "How many staves fit on a page?",
      a: "It depends on the paper and the size. On an upright Letter page without a title, **Auto** gives 11 medium single staves or 4 medium grand staves. You can choose up to 14 and 5.",
    },
    {
      q: "Can I leave out the clefs?",
      a: "Yes. On single staves, set **Clef** to **None**. On the other papers, turn off **Print clefs**.",
    },
    {
      q: "Why does the title say it can't print a letter?",
      a: "The PDF has Western European letters only. The message lists the ones it doesn't have, and they would print as question marks. The signs ♯ and ♭ print as # and b.",
    },
    {
      q: "Can I write the notes on the screen?",
      a: "Not here. This tool only makes blank paper.",
    },
  ],
  tech: [
    "The staff paper tool is one HTML file. It draws the page itself and uses three parts of the Practice Lab SDK to turn it into a file you can print.",
    { h2: "One drawing for the screen and the printer" },
    "The page is drawn once, as SVG: lines and shapes described by numbers, not by dots. The preview shows that drawing, and the PDF gets the same one. The only differences are the color and a minimum line width on the screen. So a staff can't be in one place in the preview and in another on paper.",
    { h2: "Why the size is exact" },
    "Everything is measured in points, the unit printers use, with 72 to the inch. A medium staff has 7 points between its lines, so its five lines are 28 points tall, just under a centimeter. A PDF keeps those measures. They change only if the print window scales the page.",
    { h2: "Fitting the staves" },
    "The tool takes the height that is left after the margins, the title and the name line. It divides that by the height of a staff plus the smallest useful gap, which gives the most staves you can choose. A wider gap gives the number for **Auto**. The staves are then spread evenly down the page. If you ask for only a few, they start at the top and don't drift apart.",
    { h2: "The clefs: `lab.notation`" },
    "Each clef comes from the SDK's notation part, which draws one empty bar out of sight. The tool copies the outline of its clef and scales it to your staff. The letters T, A and B are plain text, and the piano's brace is a curve drawn by the tool.",
    { h2: "The file: `lab.pdf` and `lab.export`" },
    "`lab.pdf` writes the PDF on your device. The lines stay lines, so they print sharp at any resolution. It also measures the width of text, which is how a long title is made to fit. `lab.export` then saves the finished file.",
  ],
} satisfies ToolGuide;
