# RADAR + SONAR site

Static site: overview and app tour (`index.html`), risk atlas (`atlas.html`), user manual (`manual.html`)
and paper (`paper.html`).
It contains no source code.

## Publish on GitHub Pages

1. Create a new repository and upload everything in this folder to its root (including `.nojekyll`).
2. In the repository: Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch",
   branch `main`, folder `/ (root)`, and save.
3. The address appears on the same Pages screen after about a minute.

A GitHub Pages site is readable by anyone who has the address, even when the repository is private
(private Pages needs GitHub Enterprise Cloud). Publishing from a private repository needs a paid plan.
The pages ask search engines not to index them, which lowers discovery but is not access control.
