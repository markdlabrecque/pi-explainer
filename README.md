# Pi Explainer

A [Pi Roam](https://github.com/earendil-works/pi) plugin. Ask a session's agent "Give me more information about X" and
it explains X, from your conversation, as an interactive HTML page in a widget.

- **Clarify or update** it by asking. The same widget gets a new version; earlier ones stay in its version history.
- **Export** with the bar at the bottom of the widget. The path is `docs/<topic>.html` in the session's project folder,
  and you can edit it. The agent writes the file, so each export is a short agent turn.
- **Re-export** after an update: the bar remembers the path and the file is replaced. A file that isn't this
  explainer's export is not overwritten unless you say so.

The exported file is self-contained and has no export bar.

## Install

```sh
pi-roam plugin install git:github.com/markdlabrecque/pi-explainer
```

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
```

## License

[MIT](LICENSE)
