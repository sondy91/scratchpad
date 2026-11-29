# Platform Engineer production plan

[Cloudworks map and character art direction](platform-engineer-art-direction.md) · [K9 and GitOps interaction storyboard](platform-engineer-k9-gitops.webp)

## Three interactions

- **Cloudworks.** Each destination represents one application. A node shows the app name, health, and sync state. Selecting Pod Bay zooms into a small resource graph with a Deployment and two Pod destinations. The map can show future destinations as landmarks while the first mission remains the only playable one. Use a fixed three-quarter camera. Keep movement on the outer map to deliberate node-to-node hops.
- **K9, the guide.** An original robot terrier inspired by the log browsing in K9s. It follows at a distance, then offers a three-step hint when asked. Go to the noisy Pod, inspect the probe response, then compare the requested path with the path the startup log says is available. A short pointing animation and the same text in the HUD cover touch and keyboard. The dog can celebrate after the player solves the problem.
- **Git Depot.** Outside the Pod, choose between restarting and preparing a config change. Inside the inspection panel, the evidence is `/readyz → 404` and `listening on /healthz`. The Git mailbox shows a one-line diff and a **Push fix** action. Deliver the commit cartridge to the mailbox, show **Pushed → Syncing → Healthy**, and route requests to the recovered Pod. The desired config changes on push. The live config changes during the simulated Argo CD sync. Restarting without changing the desired state reproduces the same symptom.

Everything in the mission runs against sample application state. A separate **View projects** link opens the portfolio. [K9s](https://k9scli.io/) · [Argo CD](https://argo-cd.readthedocs.io/en/stable/)

## How we would make it

| Work | First usable pass |
| --- | --- |
| Environment models | One beveled platform base, a conduit kit with straight and elbow pieces, one Pod shell, a hatch, a CRT, and a Git mailbox. Reuse the Pod shell with different lights and materials. Assemble the larger map in Godot from those scenes. |
| Characters | Two human engineers share a humanoid rig and locomotion clips. K9’s hard parts use simple joint pivots. Keep editable Blender sources and export the models and animation clips as GLB. |
| Authored animation | Start with player idle, run, jump and land, plus K9 idle, trot and point. A few readable poses matter more than smoothness early. Block out proportions at game camera distance, then polish the timing. |
| Runtime animation | Godot blends locomotion clips and moves the characters. Use tweens or state changes for hatch movement, mailbox bounce, map transitions, signal pulses, and red-to-green lights. Pair color with status text or icons. |
| Game logic | Godot owns input, collisions, camera, hints, and the simulated repo and cluster. Reuse one state machine to drive the node overlays, request paths, and mission completion. The 3D props can change without rewriting the incident. |
| Browser delivery | Export using Godot's Compatibility renderer and start with a single-threaded Web build. Load the game on demand from Astro. Test desktop movement and touch or tap-to-hop on mobile. [Godot Web export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html) |

The reference art sets shape, color, and staging. The modular kit keeps the production workload proportional to one mission and gives us pieces we can use later.

## Build in this order

1. **Movement graybox.** Use cubes for the App pad, Deployment junction, two Pod destinations, and the hatch. Export to the browser early. A first-time player should be able to see the next jump, reach the hatch, and return after missing a jump.
2. **Complete the incident.** Add sample logs, K9 hints, the diff, and the simulated push and sync. The wrong action should have a readable consequence. The right action should visibly restore the route.
3. **Finish one view.** Swap in the custom Blender parts and clips. Get the first mission to a consistent visual standard before building additional islands.

The asset handoff was checked locally with a disposable Blender blockout. Blender exported a K9 head-turn clip as GLB and Godot imported and played it, rotating the head by about 22 degrees. The playable level and its Web export are separate milestones.
