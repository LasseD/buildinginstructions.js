# Releases

## 1.0, May 29, 2020

### BFC and Harlequin geometries

See sample_view.htm for how to implement toggleable BFC and Harlequin geometries for part views. Make sure LDRBFCGeometries.js is included after LDRGeometries.js and use LDR.setMode() to set the type of geometry to generate. All geometries will have to be regenerated after changing the mode.
    
## 1.1, December 30, 2026

Repository migrated to Javascript (JS) modules.

### Migration Guide

The sample files (See README.md) have been updated to use JS modules.
Here is how the conversion was performed:

For pages using three.js, add this import map before the module script and replace classic `<script>` tags with `<script type="module">`:

```html
<script type="importmap">
  {
    "imports": {
      "three": "https://threejs.org/build/three.module.js",
      "three/addons/": "https://threejs.org/examples/jsm/"
    }
  }
</script>
```

All `three.min.js` and all other three.js files can be safely removed as they are downloaded from threejs.org instead.

#### sample_instructions.htm

`InstructionsManager` option changes:

- Rename `showEditor` to `canEdit`.
- Remove `buildAssemblies`; assemblies are now merged automatically when `canEdit` is `false`, and left separate for editing.
- Remove `setUpOptions`; the manager now initializes the options UI automatically.
- Remove `adPeek`; layout no longer reserves viewport height for an ad bar.
- `antialias` is now configurable and defaults to `true`; set it to `false` to disable antialiasing.
- `animateUIElements` makes the step rotation graphic animated. Default is `false`.

#### sample_physical.htm

Instead of setting up all of the rendering components as in sample_view.htm, the updated `Scene` from `./js/Scene.js` now handles that as well.
