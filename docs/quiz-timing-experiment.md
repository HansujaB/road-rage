# Does quiz timing change how players drive?

Mission 1 gives Jason four road-sign questions. Flagsmith assigns each eligible new browser one of two versions. The **roadside** group answers each question as its sign comes into view. The **upfront** group answers the same four questions after the story introduction, before walking to the car. Both groups drive the same road.

## What counts as success

1. **Start.** A player starts a fresh Mission 1 and receives an experiment assignment. Viewing the title screen or the public results page does not enroll anyone.
2. **Apply the rule.** The first STOP is at 174 m. The game measures whether the driver comes to a full stop behind the line on the first approach. Answering the quiz correctly earns no credit toward this measure.
3. **Try it without a reminder.** At 534 m both groups see another STOP sign with a line on the road. It has no quiz, penalty or reward. Stopping there is evidence the player applied the rule later on the same drive. Measuring longer-term retention would require another session.
4. **Compare.** Open `/results` to see how many starters reached and stopped at each sign. The primary rate is first-stop successes divided by all assigned starters, including people who left early. The later STOP also shows success among players who reached it. Read the counts alongside the rates, especially when only a handful of people have played.

Each browser profile gets a random ID for this site and environment. Reopening the game, resuming a checkpoint or resetting the career preserves the assignment and the first result for each sign. Two people sharing one browser profile count as one participant. Clearing site data or using a fresh browser profile can create a new participant. Share one stable game URL with everyone in the same group of testers.

## Set up Flagsmith Cloud

1. Sign in to [Flagsmith Cloud](https://app.flagsmith.com/). Create or select the Road Rage project and choose **Development** for the Vercel branch preview.
2. In **Environment Settings → Warehouse**, select **Flagsmith**, enable it and send a test event. Wait for **Connected**. The first event can take a few hours. Flagsmith operates this warehouse. [Warehouse setup](https://docs.flagsmith.com/experimentation/connect-a-warehouse)
3. Create and enable a multivariate string flag named `mission_1_quiz_timing`. Give the default/control the value `at_the_sign`. Add a treatment with variation key **and** string value `before_mission`. The game reads the string value, while the official results identify the treatment by its variation key.
4. In **Metrics**, create an **Occurrence** metric for event `mission1_first_stopped` with higher as better. Create another occurrence metric for `mission1_second_stopped` for the later unprompted sign. Occurrence counts whether each identity did something at least once. [Metric setup](https://docs.flagsmith.com/experimentation/create-metrics)
5. In **Experiments → Create Experiment**, choose the flag, set rollout to 100% for this Development environment, split evenly between the two versions, and select the first-stop metric as primary. Review and launch. Flagsmith assigns individual browsers, so a small sample can have uneven group sizes. [Experiment setup](https://docs.flagsmith.com/experimentation/create-an-experiment)
6. Copy the Development **client-side environment key** from the SDK keys page. To display official analysis on the public site, open **Organisation Settings → API Access → Create API Key**. Use a role with read access to the experiment results if your plan offers granular permissions. Store this token only on the server, alongside the experiment's numeric ID and the primary metric's numeric ID. The live gameplay counts work with these three fields blank. [Management API authentication](https://docs.flagsmith.com/integrating-with-flagsmith/flagsmith-api-overview/management-api/authentication)

## Connect the game and the live scoreboard

| Setting | Where to get it | What it powers |
| --- | --- | --- |
| `VITE_FLAGSMITH_ENVIRONMENT_ID` | Flagsmith Development client-side key | Browser assignment, exposure and driving events |
| `DATABASE_URL` | Neon project's **Connect** dialog, pooled PostgreSQL connection string | Persistent gameplay counts |
| `FLAGSMITH_MANAGEMENT_API_KEY` | Flagsmith Management API credential | Server reads the official statistical result |
| `FLAGSMITH_EXPERIMENT_ID` | Flagsmith experiment record | Selects the quiz timing experiment |
| `FLAGSMITH_PRIMARY_METRIC_ID` | Flagsmith primary metric record | Selects first-stop success for the analysis panel |

1. For a local run, copy `.env.example` to `.env.local`, fill in the values you have, then run `npm run db:migrate` with a Neon role that can create the table. Restart the dev server. Only the variable beginning with `VITE_` belongs in browser code.
2. In Vercel, add the values under **Project Settings → Environment Variables → Preview** for this branch. Select the Vite preset and redeploy. The build creates the experiment table when the database URL is present. For a later public release, give Production its own Flagsmith experiment and keys. Neon counters are separated by deployment environment and preview branch.
3. Open the game and the **Live results** link in separate tabs. The scoreboard polls every five seconds while visible. A successful database connection with no assigned players shows zeros. If the database is unavailable, the page says so. If Flagsmith assignment is unavailable, the game plays with roadside questions and excludes that unassigned drive from the comparison.
4. Validate on Development with fresh browser profiles. In one drive, miss the first STOP, retry, then stop correctly. The starter count should rise by one and first-stop successes should stay level. In another, stop on the first approach. Verify the corresponding group's success count rises by one. Compare its exposure and occurrence event in Flagsmith once the warehouse processes them. Use a separate environment for automated traffic.

The public scoreboard can show raw counts as soon as gameplay writes reach Neon. To update the statistical estimate, open the experiment in Flagsmith and click **Refresh results**. Flagsmith allows a refresh once every five minutes. The public panel reads the latest published estimate, caches it for up to five minutes, and shows its analysis timestamp. It can remain **Too early to call** even as the counts change. [Reading Flagsmith results](https://docs.flagsmith.com/experimentation/analyse-an-experiment)
