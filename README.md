# [Syzzling Studio](https://syyzzzz.github.io/)

Can a pause in a vocal take set the timing for a camera cut?

1. Load a take in **Take Mirror**. Onsets use two consecutive 10 ms windows above 10% of maximum RMS. Metrics use channel one. Plots scale independently.
2. In **Performance Agent**, choose that take and build a plan. The local rules look for quiet windows near three transitions. Inspect the same boundaries in **Vocal Director** and **Stage Director**.
3. Check the edit in **Frame Critic**. Twelve samples flag exposure and large changes in pixel brightness. Flashes can resemble cuts.

**Expression Lab** previews EQ, compression and gain and saves 16-bit WAV. **Score & Timing** prepares material for [CHIMERA by Jameson Hodge and contributors](https://github.com/jamesondh/chimera-vocal-synth).

Files stay in your browser. Vocal Director accepts a manual Grok chat reply. Only share briefs you are comfortable sending.

Serve with `python3 -m http.server 8000 --bind 127.0.0.1`. Mount [the companion project](https://github.com/syyzzzz/syzzling-studio) at /syzzling-studio/ for stage and score. ZIP export uses [fflate 0.8.2](fflate-LICENSE.txt).

## Cover walkthrough

Open the Love Options demo to load the same 12 seconds into all seven tools. B is an EQ comparison using the same mix. The planner uses the mix envelope, so a quiet point may reflect the accompaniment. Score & Timing opens in recording mode. No MIDI is inferred.

Frame Critic can send a selected observation to Performance Agent. Use Copy prompt and paste a chat reply to revise the timed sheet. Review what you share, especially when attaching images. No automatic submission.

The MIT license applies to Studio code. The cover excerpt and still (love.mp4 and love.jpg) are excluded. Love Options by BESTie, CHIMERA cover by Syzzling. CHIMERA by Jameson Hodge and contributors.
