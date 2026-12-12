<!--
  The text of the About overlay (the "i" button next to the title).
  The Controls list is appended below this text automatically.

  What works:
    # Heading            (## for a smaller one)
    **bold**  *italic*  `code`
    [a link](https://example.com)      opens in a new tab
    ![a picture](docs/images/gaze.png)  (the deploy only publishes index.html, description.md, css/ and js/:
                                          put pictures in one of those, or add their folder to .github/workflows/pages.yml)
    - a list item        1. a numbered item
    > a quote
    ---                  a line across
  Leave a blank line between paragraphs. Raw HTML is shown as text.
-->

# How attractors work

An attractor comes from a few simple equations that say how a point moves through space: from where the point is now, they give the direction and speed it takes next. Follow the point long enough and it settles onto a shape it never leaves. That shape is the **attractor**.

Some systems settle on a single point or a closed loop. The ones drawn here are **strange attractors**: the point keeps moving for ever without repeating itself, yet stays on the same intricate shape. They are chaotic. Two points that start almost together soon drift far apart, so the exact path cannot be predicted, but the overall shape is always the same.

This app starts from one point, steps the equations forward in many small time steps and draws the path the point leaves behind. Changing the parameters changes the shape. Some values give chaos, others collapse to a point or a loop, and the **fun zone** on the parameter polygon shows where the chaos is.

More on [Wikipedia](https://en.wikipedia.org/wiki/Attractor#Strange_attractor).

# Inspirations

- evoluteur's [strange attractors](https://evoluteur.github.io/strange-attractors/#attr=Clifford&palette=Aurora&gamma=2&turn=20&tilt=80&p=-2.126,-1.699,1.787,1.2)
- Shashank Tomar's [post on strange attractors](https://blog.shashanktomar.com/posts/strange-attractors)
- [strange-attractor-renderer](https://github.com/Icelk/strange-attractor-renderer) by Icelk
- [r/strangeattractors](https://www.reddit.com/r/strangeattractors/) and [r/PlotterArt](https://www.reddit.com/r/PlotterArt/) on Reddit
