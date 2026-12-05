# Submitting a module or plugin

1. In nvSE, open the folder of your module or plugin and run **Extensions: Submit Module or Plugin** from the command palette. nvSE signs you in with GitHub, copies the folder into `extensions/<id>/` on a fork of this repo, and opens a pull request.
2. The pull request is tested automatically: manifest, file types and sizes, syntax, blocked APIs, and a start-up test in a test editor. The results are posted on the pull request.
3. When it passes and is reviewed, it's merged. Merging packages it, uploads it, and lists it in `registry.json`, so it shows up in the launcher's Marketplace for everyone.

To update it later, raise `version` in `manifest.json` and submit again.

## manifest.json

```json
{ "id": "my-plugin", "name": "My Plugin", "type": "plugin", "version": "1.0.0", "author": "you", "description": "What it does.", "main": "main.js", "style": "style.css", "icon": "icon.png" }
```

`main.js` is an ES module that exports `activate(api)`.
