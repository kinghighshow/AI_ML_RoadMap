# AI and ML roadmap

An 18-week website that takes a complete beginner from their first line of Python to a finished AI project. It has lessons with tested examples, weekly quizzes, four phase assessments, five milestone projects and a hand-in form.

It is plain HTML, CSS and JavaScript. There is nothing to install or build.

## Put it online

1. In this repository, open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Choose the branch `main` and the folder `/ (root)`, then **Save**.
4. After a few minutes the site is at `https://kinghighshow.github.io/AI_ML_RoadMap/`.

Keep the repository public. Free GitHub accounts can only use Pages with public repositories, and the site can only read feedback from a public one.

## How submissions work

1. The student fills in the form on a milestone page. They need a free GitHub account.
2. The form opens a new GitHub Issue here with everything filled in. The student presses **Create**.
3. GitHub notifies you if you watch the repository. Choose **Watch**, then **All Activity**, to be sure.

Submissions are public. Ask students to use a first name or nickname.

## How to review

Open the **Issues** tab. Each submission is one issue.

| What you do | What the student sees on the site |
| --- | --- |
| Nothing yet | Waiting for review |
| Write a comment | In review, with your latest comment |
| Add a label called `changes requested` | Changes requested |
| Close the issue as completed | Approved |
| Close it as not planned | Closed without approval |

Create the `changes requested` label once, under **Issues**, then **Labels**.

Every milestone is marked out of 100. A pass is 70.

| Points | What to look for |
| --- | --- |
| 25 | The checklist is complete and the work runs on another computer |
| 30 | Skills from this phase and every earlier phase are used correctly |
| 25 | Honest thinking: reasons, a fair comparison, stated limits |
| 20 | Clear README, plain words and a useful AI log |

A good habit: point at any line of the project and ask the student to explain it.

## Good to know

- Quiz scores and finished weeks are saved in the student's own browser. You see an assessment score only when they submit a milestone.
- Quiz answers can be found in the page source. The quizzes are for practice, not for grading.
- GitHub lets a page check for feedback about 60 times an hour without signing in.

## Change things

| To change | Edit |
| --- | --- |
| Where submissions go, or whose are shown | `assets/config.js` |
| A lesson and its quiz | `weeks/week-01.html` to `week-18.html` |
| A project and its assessment | `milestones/milestone-1.html` to `milestone-5.html` |
| Colours and fonts | The top of `assets/style.css` |

In a quiz, the first option in the list is always the correct one. The page shuffles them for the student.

## Credits

The fonts are Figtree, Aleo, Gochi Hand and JetBrains Mono, all under the SIL Open Font License. Their licence files are in `assets/fonts`.
