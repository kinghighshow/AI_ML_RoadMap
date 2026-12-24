# AI and ML roadmap

An 18-week website that takes a complete beginner from their first line of Python to a finished AI project. It has slides for every week, lessons with tested examples, free learning resources, weekly quizzes, four phase assessments, five milestone projects and a hand-in form.

It is plain HTML, CSS and JavaScript. There is nothing to install or build.

## Put it online

1. In this repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the branch `main` and the folder `/ (root)`, then **Save**.
4. After a few minutes the site is at `https://kinghighshow.github.io/AI_ML_RoadMap/`.

Keep the repository public. Free GitHub accounts can only use Pages with public repositories.

## Connect the hand-in form to your Google Drive

You do this once. It takes about ten minutes, on a computer.

**Make the sheet**

1. Open [sheets.new](https://sheets.new) and name the sheet, for example `Student submissions`. It is saved in your Google Drive.
2. In the sheet, open **Extensions**, then **Apps Script**.
3. Delete the code you see there. Copy everything from [`google-drive/Code.gs`](google-drive/Code.gs) in this repository, paste it in, and press **Save**.

**Give it permission**

4. In the bar at the top, choose the function `setup` and press **Run**.
5. Google asks for permission. Pick your account. Because you made this script yourself, Google says it has not verified the app. Choose **Advanced**, then **Go to (your project name)**, and allow it.
6. Go back to the sheet. There are now two tabs, **Submissions** and **Students**.

**Make its web address**

7. In Apps Script, choose **Deploy**, then **New deployment**. Press the gear next to **Select type** and choose **Web app**.
8. Set **Execute as** to **Me** and **Who has access** to **Anyone**. It must be "Anyone" and not "Anyone with a Google account".
9. Press **Deploy** and copy the **Web app URL**. It ends in `/exec`.

**Tell the website**

10. In this repository, open `assets/config.js`, press the pencil, paste the address between the quotes after `scriptUrl:`, and press **Commit changes**.
11. Wait a few minutes, hand in a test project on the site, and check that it appears in your sheet.

## Update the script

Do this when `google-drive/Code.gs` changes. Your address, your rows and the permission stay the same.

1. In the sheet, open **Extensions**, then **Apps Script**. Replace all the code with the new [`google-drive/Code.gs`](google-drive/Code.gs) and press **Save**.
2. Choose **Deploy**, then **Manage deployments**, then the pencil.
3. Under **Version**, choose **New version**. Press **Deploy**.

Do not choose "New deployment", because that makes a different address.

## Student IDs, saved progress and access

Everything happens in the **Students** tab of your sheet.

1. Type an ID you choose, such as `AI-001`, and the student's name.
2. A **personal link** appears in the same row. Send it to that student only.

When the student opens the link, the site knows them. Their finished weeks, quiz scores, last step and unsent drafts are saved to their ID, so they carry on from any phone or computer where they open the link. You see **Progress** and **Last seen** in their row, and every project arrives with their ID.

**Access** is **On** or **Off**. When it is Off, the student cannot hand in, save progress or see feedback, and the site closes the lessons the next time they load a page. Their work is kept, so you can switch them On again at any time.

**Keep the columns in their order.** The script finds things by their place, so do not move, add or remove columns. You can sort the rows, delete a student or an entry, and widen columns. If the heading row is deleted, the script puts it back.

**A link got out?** Delete the code in that student's **Private code** cell and send the new link that appears. Then put the new code in the **Student code** column of their old rows in **Submissions**, so they keep their feedback.

**What this can and cannot block.** Handing in, saved progress and feedback are checked by your Google script, so nobody can get past that without a working link. The lessons are different. They are ordinary files in a public repository, so a person with technical skill can still read them on GitHub. To open the lessons to everyone, set `lessonsNeedId` to `false` in `assets/config.js`.

## What the student sees

- **Slides.** Every week opens with a short deck. It runs on the page, full screen or read aloud, and can be downloaded as a PowerPoint file.
- **One step at a time.** A lesson shows one small part, then the next. The page remembers the last step. "Show everything on one page" turns this off.
- **Focus mode.** The button at the top of a lesson hides the menus, the list of steps and the footer, and stops all movement. Esc leaves it.
- **The road on the home page** turns red up to the week the student has reached.
- **Videos.** Every week has one main video that plays on the page. YouTube is contacted only after the student presses play.
- **Learning resources** collects the videos, readings, interactive pages and exercises. It also shows which week covers each unit of the four courses.

## How to review

You get an email for each project. Open the sheet, and in that row:

1. Open the **Project link** and look at the work.
2. Pick a **Status**: Waiting for review, In review, Changes requested or Approved.
3. Type a **Score** and your **Feedback**. Press Alt + Enter (Option + Enter on a Mac) for a new line.

The student sees the status, score and feedback the next time they open the milestone page or **Progress**. They get no email, so tell them to look.

You can sort, colour or filter the sheet. Do not rename the tab, move the columns or change the last two columns.

Every milestone is marked out of 100. A pass is 70.

| Points | What to look for |
| --- | --- |
| 25 | The checklist is complete and the work runs on another computer |
| 30 | Skills from this phase and every earlier phase are used correctly |
| 25 | Honest thinking: reasons, a fair comparison, stated limits |
| 20 | Clear README, plain words and a useful AI log |

A good habit: point at any line of the project and ask the student to explain it.

## Good to know

- Progress is saved to the student's ID a few seconds after each change. Without a personal link it stays in that browser only.
- Quiz answers can be found in the page source. The quizzes are for practice, not for grading.
- Submissions are private: only you can open the sheet. Each student has a private code inside their personal link, and the site uses it to show them their own feedback only. If a student loses the link, copy it again from the **Students** tab.
- The script address is visible in the website's code. Someone who finds it could send a fake entry, but could not read your sheet. The script accepts 200 entries a day at most.
- The form takes links and text, not files. Students share files through their project link.

## Change things

| To change | Edit |
| --- | --- |
| Where submissions go, and whether lessons need an ID | `assets/config.js` |
| A lesson and its quiz | `weeks/week-01.html` to `week-18.html` |
| The PowerPoint files | `slides/week-01.pptx` to `week-18.pptx` |
| The list of free resources | `resources.html`, and the "Learn more" step in each week |
| A project and its assessment | `milestones/milestone-1.html` to `milestone-5.html` |
| Colours and fonts | The top of `assets/style.css` |

The slides on a week page and the PowerPoint file are separate. If you change one, change the other too.

In a quiz, the first option in the list is always the correct one. The page shuffles them for the student.

## Credits

The fonts are Figtree, Aleo, Gochi Hand and JetBrains Mono, all under the SIL Open Font License. Their licence files are in `assets/fonts`.
