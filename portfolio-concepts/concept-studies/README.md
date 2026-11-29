# The Cutting Room and Platform Engineer

Concept art and interaction notes for Austin's portfolio. The images show mock screens. The project labels and incident are examples.

## The Cutting Room

[Compare the multitrack and screening room layouts](cutting-room-directions.webp)

In the proposed **multitrack** layout, each project gets a row. The comparison board also shows an alternative for a single project, with Story, Build, and Test as layers. Its clips are chapters, such as the demo, how it works, and an outtake. Selecting a clip updates the large frame and project notes. The playhead navigates chapters in the selected project. The other rows are available for browsing, independently of playback. Use chapter names for stills and reserve timecode for clips with actual durations.

The **screening room** layout gives the selected project more space, using a horizontal filmstrip to switch projects. Keep it as the compact layout on phones. The chapter tabs and a direct case study link should remain in the same place in both layouts.

**First prototype:** Use Software Factory as the only complete reel. Include a simple feature request example, a view of its path through tests and review, and an outtake about a tradeoff Austin chooses to share. A still, diagram, or short real screen recording can serve as a chapter. A visitor should be able to reach a case study without using the playhead.

## Platform Engineer

[Title screen](platform-engineer-title.webp) · [Early gameplay concept](platform-engineer-first-shift.webp)

[Cloudworks map and character art direction](platform-engineer-art-direction.md) · [K9 and production plan](platform-engineer-production.md)

**Start shift** opens a small 3D inspection playground. **View projects** takes visitors straight to The Cutting Room. On the map, application tiles lead to smaller levels. Inside an application, its resource graph becomes physical terrain. A Deployment is a junction, its Pods are rooms, and their hatches and pipes are shortcuts into diagnostic views. Choose between two human engineers. K9, a robot terrier, gives optional hints.

### Rollout Rumble at Pod Bay

1. Start outside an application whose rollout has stalled. Follow its graph to the Deployment. For the first encounter the map shows only the Deployment and its two Pods, with ReplicaSet detail available for a later level.
2. Pick between a green Pod that is serving traffic and a coral Pod with a very loud alarm. The coral Pod is running, but its status says **Not ready**. Enter its maintenance hatch.
3. Inside, the logs show requests to `/readyz` returning 404. A startup message says the app exposes `/healthz`. Try restarting the Pod and watch the same error return, or fix the probe path in the simulated Git config.
4. Apply the change and watch the visible rollout complete. The two Pods turn green, the request cubes spread across them, and the incident summary offers a short explanation. The room and traffic path make the fix visible.

The graph is inspired by Argo CD, with a toy simulation of syncing desired and live state. Everything in Rollout Rumble can run from sample data in the browser. [Argo CD overview](https://argo-cd.readthedocs.io/en/stable/) · [Kubernetes probes](https://kubernetes.io/docs/concepts/workloads/pods/probes/)

| Later mini-game | Player action |
| --- | --- |
| Queue Jam | Redirect request cubes into a spare lane, or add a worker before the queue overflows. |
| Drift Switch | Compare two versions of a room, then choose whether to restore the live room or update the intended design. |
| Canary Run | Open a smaller route for an experimental release and decide whether to expand it after seeing its error rate. |

**First prototype:** Greybox an App pad, a Deployment junction, two Pod destinations, and one Pod interior in Godot with a fixed three-quarter camera. Build jumping, hatch entry, inspection, and the two repair actions. Use a small state machine for **Rollout stalled → Checking → Healthy**. A tapped node can offer the same inspections on phones. Add the cartoon art after the graph reads clearly and the incident is fun to solve.
