# Adoption plan: getting musicians to find, use and come back to Practice Lab

**30 December 2026 · Started.** Part A (steps an agent can do alone) is under way; Part B waits for Bryan, one step at a
time. Ads stay paused. This is the only adoption plan: it replaces the exposure plan, the outreach checklist, the
growth and search proposal, the first-practice plan and the Reddit draft, all in the [archive](../archive/README.md#adoption).

## The short answer

1. **Give people a link worth sending.** The music sites that lasted grew because one person sent another something they had to
   open: a teacher's exercise, a chord chart, a loop. Practice Lab can already do this: any tool opens with the settings you
   chose from one link, with no account. Almost nobody knows. Teach it, and give it to teachers first.
2. **Win small searches, and expect small numbers.** "Online metronome" and "guitar tuner" belong to big brands. "Metronome that drops beats
   at random" and "3 against 2, tap both hands" returned weak pages, and our tools do those jobs. **Few people search for
   them:** Google Ads called 7 of the 10 practice phrases we tried "low search volume". So write a few good pages, not dozens, and don't
   count on search alone.
3. **Ask in a few places, properly.** Three to five communities where the rules allow it or staff say yes, with one exercise each.
   Not 150.
4. **Don't pay for visitors yet.** Nothing we found shows small ad tests paying back for a free tool, and we could not read the result.
5. **Expect it to be slow.** Search pages take months. A launch is a one-day spike.

The AI builder still leads the home page, because no one else offers it. It is a poor first door from outside, though: few people
search for it, and several music communities are wary of AI. So outside links lead to a working exercise, and the builder is
the next step: "make your own version".

The evidence, with a source for every claim, is in the [adoption research](adoption-research.md). None of those pages could be
opened from the cloud machine, so each is marked as seen in search results only.

## What we know about today

| What | Figure | How far to trust it |
| --- | --- | --- |
| Accounts, 7 December | 5, two of them staff | Exact, old |
| Visits, about 8 days to 7 December | about 760 | Counts our own visits and tests too |
| Tools opened, same days | 525 | Same |
| Outside purchases | None | Exact, old |
| Clicks from Google Ads | 4 by 7 December, all from unrelated song searches ([record](../features/google-ads.md)) | Exact, too few to mean anything |
| Demand for our phrases, 7 December | Of ten added to Google Ads, 7 were "low search volume", silent-bar ones included; "gap click metronome" and "online metronome" were not | The only real demand figure we have |
| Posts | Three on Reddit, 6 December ([history](#what-has-been-posted)) | No result was recorded |

**At this size most tests can't give an answer.** To tell a 20% start rate from 25% takes about 1,100 visitors on each side. So
there are no A/B tests here. We use three kinds of evidence, and say which one it is:

- **Yes or no:** the page is indexed, staff agreed, the teacher used it.
- **Counts we can see:** Search Console impressions for a page, after 8 to 12 weeks.
- **What a person did:** someone watched on their own phone. Eight people will show the biggest problems, not percentages.

## Part A: steps an agent can do alone

✓ means built on 30 December 2026 on `claude/adoption-plan`. It counts from the day it is live.

In order of value. Each is a small commit with its tests. None changes how a tool looks or works.

| # | Step | Why | Effort | How we'll know | Stop when |
| --- | --- | --- | --- | --- | --- |
| A1 ✓ | **Keep retired pages out of search.** Seven tools were taken off the list on 19 December, but their pages tell Google "index me" again once they load. | Retired, thinner pages compete with the good ones. | Hours | A test; later, gone from Search Console | Done once |
| A2 ✓ | **Say what the metronome does.** The page people should find for silent bars and random silent beats is titled only "Online Metronome". Fix titles and descriptions that are too long or too thin elsewhere too. | It's our best match to a weak search, and the page that used to hold it is retired. | Hours | Impressions for "silent bars" searches | 12 weeks without any |
| A3 ✓ | **Link every tool from other tools.** Three practice pages get no link from a related tool, five get one. | Google and visitors find pages by links. | Hours | A test: every listed page has at least two | Done once |
| A4 ✓ | **Correct the guides.** Old button names, wrong setup commands. | A wrong guide loses the visitor it won. | Hours | Checked against the app | Done once, then with each change |
| A5 ✓ | **A guide for teachers: send a student an exercise that is already set up.** | Point 1 above. Part B sends people to it. | A day | A teacher uses it (B2) | Two teachers say it's no use |
| A6 | **Guides for jobs our tools do and search answers badly**, one at a time: 3 against 2 with both hands; soloing over your own chord changes; a metronome that drops beats at random (a part of the silent-bar guide, not a page of its own). All three are written. Reading bass or alto clef into the microphone **waits**: the tool has three bass tunes and one alto, too few for an honest guide. | Point 2 above. | Half a day each | Impressions after 8 to 12 weeks | No impressions at 12 weeks: fold it into its tool's page and write no more like it |
| A7 ✓ | **Link the guides and the tools both ways**, and put Templates, Pricing and Accuracy in the footer. | Only one practice page links to a guide. | Hours | A test | Done once |
| A8 ✓ | **A real "not found" for guide addresses that don't exist.** | They answer "fine" today, which confuses search engines. | Hours | A test | Done once |
| A9 ✓ | **Share pictures and page data:** a real picture for Pricing and Accuracy, a true "last changed" date for each page, author and date on guides. | Links look better when shared. | A day | Checked in the built pages | ✓ |
| A10 ✓ | **Looping and slowing a recording** (Song Studio): a guide for "Amazing Slow Downer in the browser" searches. | Weak results, and a strong tool. | Half a day | As A6 | As A6 |
| A11 | **Read the numbers each month** and act by [these rules](#reading-the-numbers). | So the plan changes with what happens. | An hour a month | A dated line in this file | Needs [B3](#b3) |

**Not doing:** a page for each tempo, key or instrument; pages for songs; more languages for the guides until the English page
gets impressions; more work on `llms.txt` or FAQ markup (Google dropped FAQ results in May 2026, and two large studies found no
effect from `llms.txt`); streaks and leaderboards; opening every Community tool to search.

## Part B: steps that need Bryan

Ranked by what they are likely to bring for the time. Do one, see what comes back, then do the next. **Nothing here is
posted, sent or changed until you do it or say yes to that one step.**

Before any post: read that place's rules that day (ours are second-hand), say you made it, stay to answer for a day, and put
the text in your own words. Then add a row to [the history](#what-has-been-posted).

The exercise link used below opens the metronome set to two bars of click, two bars silent:

```text
https://practicelabmusic.com/practice/online-metronome?settings=eyJzaWxlbnRCYXJzIjoiMi0yIn0
```

<a id="b1"></a>

### B1. Check Song Studio is back on the list (1 minute)

**This looks done.** On 30 December the live site had it on the Templates page and in the sitemap, open to search engines. A build reads the
hidden list, so it was off that list by the last one. Check it once, then tick [A33](../human-tasks.md#a33).
**Worked if:** you see it in Templates while signed out.

<a id="b2"></a>

### B2. Give one exercise to one teacher you know (5 minutes, then a reply next week)

The best test there is of point 1. Send it by text or email, to someone who teaches adults.

> Hi [name], I've been building a free practice site and I'd like a teacher's honest opinion. This link opens a metronome that
> plays two bars and then goes silent for two, so your student has to keep the time themselves: [link]. No account needed.
> Would you give it to one adult student this week, and tell me next week whether they used it and whether you'd set it again?
> "No, and here's why" is just as useful.

**Worked if:** the teacher sets it a second time without being asked. Liking it doesn't count. **Then:** ask two more teachers.
**Stop if:** three teachers try it and none sets it again; ask what they use instead before building anything.
Three trials and two repeats in a month is a goal for learning, not proof. The [teacher study](../investigations/02-teacher-assignment.md)
has the longer version.

<a id="b3"></a>

### B3. Export the numbers (15 minutes, once a month)

Sessions can't sign in to these. Save the exports in the main checkout's `scratch/adoption/` and tell a session.

1. Search Console → Performance → last 28 days → Export. Then Indexing → Pages → Export.
2. Google Analytics → Reports → Acquisition → Traffic acquisition, last 28 days → Share → Download.
3. Admin → Growth: a screenshot.

**Worked if:** a session can fill in the table at the top of this file.

<a id="b4"></a>

### B4. Watch people use it for the first time (2 hours in all, over a week)

Three people first, up to eight, each on their own phone: adult musicians who have never seen it. Say only "find something here to
practise with, and use it". Don't help for two minutes. Write down where they stop. This is [C8](../human-tasks.md#c8); the script and
worksheet are in the [study kit](../investigations/01-05-study-kit.md). Ask after a week whether they opened it again.
**Worked if:** you can name the one thing that stopped most of them. Fix that before the posts below.

<a id="b5"></a>

### B5. TalkBass: ask staff, then post one exercise (10 minutes, then 30)

Bass players talk about this exact exercise there. Another maker's "honest feedback" thread got useful replies, but the site has a
commercial user policy, so ask first. **Where:** the site's Contact link. **When:** any weekday.

> Hi, I play and I've built a free browser practice site, practicelabmusic.com. I'd like to post one exercise and ask for honest
> feedback: a metronome that goes silent for two bars so you find out if you hold the time. It's free with no account and no ads.
> The site also sells optional credits for an AI feature, which I wouldn't mention in the thread. Is that all right, and which forum
> should it go in?

If they say yes:

> **Title:** Can you hold the time when the click stops for two bars?
>
> I made this, so take that into account. Set a slow tempo, 70 or so, and play a one-note groove. The click plays for two bars and then
> drops out for two. When it comes back you hear at once whether you rushed or dragged: [link]
>
> It's free and there's no account. I rush the second silent bar almost every time. Which bar do you lose it in, and is there a
> setting you'd want that isn't there?

Keep the "I rush" sentence only if it's true. **Worked if:** five people describe their own result.
**Stop if:** staff say no, or say nothing for two weeks.

<a id="b6"></a>

### B6. r/musiced: ask the moderators (10 minutes, then 30)

Teachers who can reuse an exercise with a whole class. App posts get pushback there, so ask first. **Where:** "Message the mods".

> Hi, I built a free practice site and I've written a short guide on sending students an exercise that opens already set up, with
> no student accounts. Would a post about that be welcome, or is there a thread for it? I'd say plainly that I made it.

If yes, post the exercise, not the site: what a student does in two minutes, the link, and one question ("What would stop you using this in
class?"). Have the answer to "what do you collect about students?" ready: without an account, practice data stays in the
browser, and the site counts visits with Google Analytics and Cloudflare. **Worked if:** one teacher says they used it.

<a id="b7"></a>

### B7. r/WeAreTheMusicMakers, the weekly thread (10 minutes)

Tools you built are reported as welcome in the weekly thread, and only there; a separate post can mean a ban.

> I made a free set of practice tools that run in the browser: a metronome that drops out to test your time, a looper, a polyrhythm
> trainer for both hands. No account. If none of them fits, you can describe the exercise you want and it builds one (that part uses AI
> and needs a sign-in). I'd like to know which one you'd open twice: https://practicelabmusic.com/templates

**Worked if:** anyone names one. **Stop after:** two tries with no replies.

<a id="b8"></a>

### B8. List it on AlternativeTo (30 minutes, once)

People look there for a replacement for a named app. Needs a free account in your name; the queue is reported to take months.
**Listed as an alternative to:** Soundbrenner Metronome, Pro Metronome, Amazing Slow Downer (once B1 is done).

> Practice Lab Music is a set of free practice tools for musicians that run in the browser: a metronome with silent bars, a looper, a tuner
> with a drone, ear training, rhythm reading, sight-reading that listens, and chords to play along with. Use them without an account. You
> can also describe an exercise and have AI build it, with a free allowance and optional paid credits.

**Worked if:** it shows up as a referrer in B3.

<a id="b9"></a>

### B9. Show HN, once (an hour of writing, a day of answering)

The best single shot for a tool people can try at once, but only after B4 and the faster first visit are live.
**Hacker News bans text written or edited by AI, so there's no draft here; write every word yourself.** New accounts can't post
a Show HN for now, so take part for some weeks first. Don't ask friends for votes or comments. It wants something "deeply personal and
interesting to you", not a "quickly-generated" one-off, that people can try without signing up (rules read 30 December). Facts you can use:

- The title has to start with "Show HN:" and say what it is.
- Link to something that works at once without an account: the templates list or one tool.
- What is unusual: each tool is one HTML file in a locked-down frame on a separate site; AI writes new ones from a description;
  the metronome's clicks are scheduled on the audio clock; the code is public.
- Expect questions about generated code being unsafe, about cost, and why it isn't just a chatbot.

**Worked if:** people talk about practising, not only the code. The traffic will be gone in two days; that's normal.

<a id="b10"></a>

### B10. Three short notes (20 minutes each)

| To | How | Text |
| --- | --- | --- |
| Teaching Music, "Music Room" (NAfME's magazine) | through [its Teaching Music page](https://nafme.org/publications-resources/teaching-music/advertise/), one sharp picture, 125 words at most; members go first | See below |
| Color In My Piano and Midnight Music (reviewers teachers read) | Color In My Piano's site; support@midnightmusic.com | "I made a free browser tool that lets a teacher send a student an exercise that is already set up, with no student account. Would you try it with one student? If it's any good I'd be glad of a mention, and if it isn't I'd like to know why. [guide link]" |
| Apple's featuring team | App Store Connect → Featuring Nominations, two weeks to three months before an update | What's new in that update, and that one person makes it |

> **Practice Lab Music** is a free website of practice tools that lets a teacher send a student an exercise already set up. Choose the
> tempo and settings, copy the link, and the student opens exactly that, with no account. There's a metronome that goes silent for
> whole bars so students learn to keep time themselves, rhythm reading with timing feedback, note reading, interval and chord ear
> training, and sight-reading that listens through the microphone. Teachers can also describe an exercise in a sentence and have it built
> with AI. The ready-made tools are free. practicelabmusic.com

**Later, only if the first ones go well:** JustinGuitar and Piano World (ask staff first), r/SideProject again with something new, Product Hunt.
**Don't bother:** r/piano, r/InternetIsBeautiful, The Gear Page, VI-Control, posting on Violinist.com, Ultimate Guitar, Sound On Sound,
BetaList, paid AI directories, paid MTNA or NAfME ads ([why](adoption-research.md#c-communities-and-their-rules)).

### Decisions only you can make

Each has a recommendation. None is needed for the steps above.

| Question | Recommendation | Why |
| --- | --- | --- |
| Count two more things, without content or names: a setup link was copied, and a setup link was opened? | **Yes** | It's the only way to see point 1 working. Today nothing records it, and the detailed practice events cover three tools, two of them retired. Needs a line in the privacy policy. |
| Say in the FAQ, the "Your data" guide and `llms.txt` that Song Studio sends a recording to a server when you ask it to split or write out a song? | **Yes**, with the privacy policy's own words | The policy says it; these three leave it out. Text to add: "If you ask Song Studio to separate the instruments or write each one apart, that recording is sent to our processing service for that one job and deleted when it's done." Written in all six languages in `db99fde8`, then taken out: on your yes, `git revert` the commit after it. |
| Let teachers put a tool inside their own page (embedding)? | **Not yet** | It means relaxing a security header. Wait until a teacher asks. |
| Turn ads back on? | **No** | See point 4. If you ever do, the old pilot's settings are [archived](../archive/plans/exposure-plan.md#google-search-pilot) and the account's state is in [Google Ads](../features/google-ads.md). |

## Reading the numbers

| What the export shows | What to do |
| --- | --- |
| A page has no impressions after 12 weeks | Check it is indexed. If it is, nobody searches for it: fold it into another page |
| Impressions but no clicks | Rewrite the title and description to match the search |
| Clicks but people don't start | Watch someone do it (B4); fix the first screen |
| People start but don't return | Offer the next exercise or a harder setting; don't look for more visitors yet |
| A post brings visits for a day | Normal. Look at who came back a week later |

Compare the same 28 days, searches with and without our name, and give plain counts ("3 of 11"), never a percentage of a small number.
Google Analytics misses people who block it.

**Check this plan again on 31 March 2027,** when pages from January have had their 12 weeks. If no page has impressions and no teacher has
set an exercise twice, stop writing pages and spend the time on what people in B4 said.

## When someone likes it

Ask before quoting, with the exact words and where they would go: "May we quote this sentence on the page for this exercise? Please
check the wording and whether we may use your name." Never offer credit or money for a good review, say so if the person knows you, and
keep students' names, lessons and recordings out of this public repository.

## What has been posted

Newest first. Add a row for each public post, with its link.

| Date | Where | Post | What it shares |
| --- | --- | --- | --- |
| 2026-12-06 | Reddit · r/IMadeThis | [Transcribe Helper showcase (updated body)](https://www.reddit.com/r/IMadeThis/comments/1yemdti/i_made_a_browser_riff_trainer_that_loops_the/) | Links to Transcribe Helper and asks guitarists to slow and loop a recorded phrase. Reddit retains the original title. |
| 2026-12-06 | Reddit · r/SideProject | [I built a browser practice lab for musicians. What exercise would you keep coming back to?](https://www.reddit.com/r/SideProject/comments/1yem8wg/i_built_a_browser_practice_lab_for_musicians_what/) | Links to the template library, asks which exercise people would use again, and mentions the optional AI builder. |
| 2026-12-06 | Reddit · r/alphaandbetausers | [Can you hold the beat when the metronome goes silent?](https://www.reddit.com/r/alphaandbetausers/comments/1yem4ww/web_can_you_hold_the_beat_when_the_metronome_goes/) | Links to the two-minute silent-bar metronome challenge and asks for feedback on instructions and audio. |

Also ready since December and never sent: the OpenSheetMusicDisplay "Built with" listing for the Score Player ([F3](../human-tasks.md#f3)).

## Where the older plans were wrong

- **They led with the Timing Trainer's page.** It was retired on 19 December; the metronome does that job now.
- **150 places to post** is a job for a team. By today's reported rules many of them say no.
- **The $150 search test** needed 30 first practices to mean anything, at a guessed price per click.
- **Weekly scorecards with dozens of figures** suit a site with a hundred times the visitors.
- **What they had right, and is kept here:** an exercise first and the site second; a second assignment beats a compliment; ask
  staff before posting; watch people before buying traffic.
