# Why Category 2

The hackathon offers three categories. The brief was to pick the one with the best chance of
winning, not the one that is easiest to demo.

## The three candidates

**Category 1 (VAL/GC): VALORANT tactical scouting, utility placement, operator profiler.**
The blueprint wants heatmaps of where a team places Cypher wires or holds an Operator angle. GRID
supplies the *player's* position at the moment an ability is cast and explicitly does not supply
the landing position; the rules invite inference. With no map-coordinate truth in the data, every
heatmap would be an assumption with a professional-looking colour scale — exactly the kind of
artifact a Cloud9 VALORANT coach would dismantle in one question. High risk, high craft cost.

**Category 3 (Event Mini Game).** A booth game is judged on fun, which is subjective, and the
judging panel includes esports operations people rather than game designers. A polished game is
also the most crowded category in a public hackathon: it is the one a thousand entrants can
attempt without domain knowledge. Differentiation is hardest here.

**Category 2 (LoL): macro scouting and draft management.** The data contains everything a draft
tool needs — every ban, every pick, in order, with patch, side and winner, across 735 series and
two seasons that both used Fearless. Every claim can be checked against the feed. The rules are
deterministic and testable (20 steps, five bans and five picks per side, a shrinking pool), so
"does it work" has an objective answer. And the Fearless rule is new enough that spreadsheets and
public draft sites still get the *series* view wrong: they model one draft at a time.

## The deciding factors

| Factor | Cat 1 | Cat 2 | Cat 3 |
| --- | --- | --- | --- |
| Ground truth available for every displayed number | no (landing spots) | **yes** | n/a |
| Deterministic rules that can be unit tested | partly | **yes** | yes |
| Domain knowledge a solo entrant can show in a month | deep | **deep** | broad |
| Differentiated from a thousand other entries | yes | **yes** | no |
| Judges' own workflow (coaches, analysts) | high | **high** | medium |

Category 2 also maps cleanly onto all five equally weighted criteria: a real extraction and model
pipeline (technological implementation), a product with four coherent views (design), the three
questions a staff actually asks (potential impact), a Fearless pool as a first-class object
(quality of the idea), and an in-app method tab plus a 3-minute script (presentation).

## What we gave up

The VALORANT category has a more visceral demo — a heatmap of trapwires. We chose the category
where every pixel on screen can be defended with a query against the official feed.
