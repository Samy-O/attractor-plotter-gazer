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

## Reading the equations

The **Equations** box under the system menu shows one line per axis. **x**, **y** and **z** are the point's position in space. **dx/dt** reads "the change in x over a tiny step of time": the **d** stands for a tiny difference, and **t** is time. So `dx/dt = σ(y − x)` says how fast x is changing right now, and in which direction. The letters that are not x, y or z (σ, ρ, a, b and so on) are the **parameters**: fixed numbers set with the sliders or the shape, which stay the same while the point moves. Each line uses the current x, y and z, so every axis pulls on the others, and that feedback is what folds the path into its shape.

# Parameter shapes

Systems with 2 or more parameters can be set with sliders, or with a shape under the **Square** or polygon tab.

## Triangle

Each corner is one parameter and its median is that parameter's slider. The centre gives the default values. Moving toward a corner raises that parameter and lowers the other two.

## Pentagon and hexagon

Each corner is one parameter. The centre gives the default values. Moving toward a corner raises that parameter and lowers the others. The dot on each spoke shows its value: centre is the minimum, halfway the default, the corner the maximum.

## Square

Left to right is the first parameter, bottom to top the second. The centre gives the default values, the edges the minimum and maximum.

# Fun zone

The fun zone is the area of the parameter polygon where the attractor is most likely to adopt its characteristic chaotic form. It is computed numerically then smoothed out, and should be used as a hint to where to look for interesting shapes. Mistakes and happy accidents can still happen inside and outside the fun zone.

# Inspirations

- evoluteur's [strange attractors](https://evoluteur.github.io/strange-attractors/#attr=Clifford&palette=Aurora&gamma=2&turn=20&tilt=80&p=-2.126,-1.699,1.787,1.2)
- Shashank Tomar's [post on strange attractors](https://blog.shashanktomar.com/posts/strange-attractors)
- [strange-attractor-renderer](https://github.com/Icelk/strange-attractor-renderer) by Icelk
- [r/strangeattractors](https://www.reddit.com/r/strangeattractors/) and [r/PlotterArt](https://www.reddit.com/r/PlotterArt/) on Reddit
