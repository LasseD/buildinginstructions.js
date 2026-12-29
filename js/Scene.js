'use strict';

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { MeshCollector } from './LDRLoader.js'
import { Colors } from './colors.js'
import { LDRLoader } from './LDRLoader.js'
import { Studs } from './LDRStuds.js'
import { ColorPicker } from './LDRColorPicker.js'

const DEFAULT_FOV = 20; // Camera frustrum vertical field of view.

let Scene = function(parentElement, model, color, options) {
    if(!options)
        throw new Error("Initialize Scene with parentElement, model, color and options as arguments");

    let self = this;
    this.initialized = false; // Can only be initialized once!

    this.parentElement = parentElement;
    this.model = model;
    this.color = color;
    this.options = options;

    // Drawing canvas:
    this.canvas = document.createElement('canvas');
    parentElement.appendChild(this.canvas);

    // Scene objects:
    this.threeScene = new THREE.Scene();
    this.roomObject = new THREE.Group();
    this.threeScene.add(this.roomObject);

    // Light, floor and background:
    this.pointLights = [];
    this.directionalLights = [];
    this.hemisphereLight = new THREE.HemisphereLight(0xF4F4FB, 0x30302B, 0.65);
    this.threeScene.add(this.hemisphereLight);
    this.R = null; // Radius of floor.
    this.floor = null;
    this.threeScene.background = new THREE.Color(0xFBF3FF);

    // Set up renderer:
    this.renderer = new THREE.WebGLRenderer({canvas:this.canvas, antialias: true});
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMapSoft = true;

    // Set up camera:
    this.camera = new THREE.PerspectiveCamera(DEFAULT_FOV, 16/9.0, 0.1, 100000); // Default aspect ratio 16/9 will be changed once model is loaded
    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.addEventListener('change', () => self.onCameraMoved());
    this.orbitControls.handleKeys = false;
    this.orbitControls.screenSpacePanning = true;
    
    // Rendering elements:
    this.setUpModelDrawingElements();
}

Scene.prototype.setUpModelDrawingElements = function() {
    this.baseObject = new THREE.Group();
    let opaqueObject = new THREE.Group();
    let sixteenObject = new THREE.Group();
    let transObject = new THREE.Group();
    this.baseObject.add(opaqueObject); // Draw non-trans before trans.
    this.baseObject.add(sixteenObject);
    this.baseObject.add(transObject);
    this.threeScene.add(this.baseObject);
    this.mc = new MeshCollector(opaqueObject, sixteenObject, transObject);
}

Scene.prototype.render = function() {
    if(this.composer)
        this.composer.render();
    else
        this.renderer.render(this.threeScene, this.camera);
}

Scene.prototype.onCameraMoved = function() {
    if(!this.size)
    	return; // Called before ready
    let cameraDist = this.camera.position.length();
    this.camera.near = Math.max(0.5, cameraDist - this.size.diam*3);
    this.camera.far = cameraDist + this.size.diam*4;

    this.camera.updateProjectionMatrix();
    this.render();
}

Scene.prototype.onWindowResize = function() {
    this.onChange(window.innerWidth, window.innerHeight);
};

Scene.prototype.onChange = function(eleW, eleH) {
    this.renderer.setSize(eleW, eleH);
    this.camera.aspect = eleW/eleH;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.threeScene, this.camera));
    if(!this.mc.attachGlowPasses(eleW, eleH, this.threeScene, this.camera, this.composer))
        this.composer = null;

    this.onCameraMoved();
}

Scene.prototype.addPointLight = function() {
    const color = 0xF6E3FF;
    const intensity = 0.7;
    const dist = this.size.w*1.5;
    const y = this.size.h*2;
    let light = new THREE.PointLight(color, intensity, 2*(dist+y));
    
    light.castShadow = true;
    light.shadow.mapSize.width = Math.floor(2.5*this.size.diam); // Adjust according to size!
    light.shadow.mapSize.height = Math.floor(2.5*this.size.diam);
    light.shadow.camera.near = 0.5;
    light.shadow.camera.far = 2*(dist+y);
    light.shadow.radius = 8; // Soft shadow
    light.position.set(dist, y, dist);

    this.threeScene.add(light);
    this.pointLights.push(light);
    return light;
}

Scene.prototype.addDirectionalLight = function() {
    const dist = this.size.w*1.5;
    const y = this.size.h;
    const diam = this.size.diam;

    let light = new THREE.DirectionalLight(0xF6E3FF, 0.4); // color, intensity
    light.position.set(-0.05*dist, y, -0.02*dist);
    light.lookAt(0,0,0);
    
    light.castShadow = true;
    light.shadow.mapSize.width = Math.floor(3*diam); // Adjust according to size!
    light.shadow.mapSize.height = Math.floor(3*diam);
    light.shadow.camera.near = 0.5;
    light.shadow.camera.far = 3.5*(dist+y);
    light.shadow.camera.left = -diam;
    light.shadow.camera.right = diam;
    light.shadow.camera.top = diam;
    light.shadow.camera.bottom = -diam;
    light.shadow.radius = 8; // Soft shadow

    this.threeScene.add(light);
    this.directionalLights.push(light);
    return light;
}

let LightIdx = 1;
Scene.prototype.registerLight = function(light, folder) {
    let self = this;
    let h = light.type === "PointLight" ?
      new THREE.PointLightHelper(light, 5, 0xFF0000) :
      new THREE.DirectionalLightHelper(light, 5, 0x0000FF);
    h.visible = false;
    this.threeScene.add(h);

    let size = this.size;

    function r() {
        light.lookAt(0,0,0);
        self.render();
    }

    let c = folder.addFolder('Light ' + ENV.LightIdx++);
    c.add(light.position, 'x', -10*size.w, 10*size.w).onChange(r);
    c.add(light.position, 'y', -size.h, 5*size.h).onChange(r);
    c.add(light.position, 'z', -10*size.l, 10*size.l).onChange(r);
    c.add(light, 'intensity', 0.0, 1.0).onChange(r);
    function setColor(v) {
        light.color = new THREE.Color(v);
        h.update();
        r();
    }
    let options = {
        color: '#FFFFFF',
        Remove: function(){self.threeScene.remove(light); self.threeScene.remove(h); folder.removeFolder(c); r();},
    };
    c.addColor(options, 'color').onChange(setColor);
    c.add(h, 'visible').name('show helper').onChange(r);
    c.add(options, 'Remove');
    c.open();
}

Scene.prototype.resetCamera = function() {
    let cameraDist = 2*Math.max(this.size.w, this.size.l);
    this.camera.position.set(cameraDist, 0.65*cameraDist, cameraDist);
    this.camera.lookAt(new THREE.Vector3());
    this.camera.fov = DEFAULT_FOV;
    this.camera.updateProjectionMatrix();
    this.render();
}

Scene.prototype.repositionFloor = function(dist) {
    let b = this.mc.boundingBox;
    this.setSize(b);
    this.resetCamera(); // Updates distance

    this.baseObject.position.set(-b.min.x - 0.5*(b.max.x - b.min.x), 
				 -b.min.y - 0.5*(b.max.y - b.min.y), 
				 -b.min.z - 0.5*(b.max.z - b.min.z));
    this.roomObject.position.set(0, dist - 0.5*(b.max.y - b.min.y), 0);
    this.onCameraMoved();
}

Scene.prototype.setSize = function(b) {
    let bump = x => Math.max(100, x);
    let w = bump(b.max.x-b.min.x), l = bump(b.max.z-b.min.z), h = bump(b.max.y-b.min.y);
    this.size = {w:w, l:l, h:h, diam:Math.max(w,l,h)};
}

Scene.prototype.build = function() {
    let b = this.mc.boundingBox || new THREE.Box3(new THREE.Vector3(), new THREE.Vector3(1,1,1)); // To build scene around.
    this.setSize(b);

    // Model:
    var elementCenter = new THREE.Vector3();
    b.getCenter(elementCenter);
    this.baseObject.position.set(-elementCenter.x, elementCenter.y, -elementCenter.z);

    // Lights:
    this.addPointLight();
    this.addDirectionalLight();
}

Scene.prototype.buildFloor = function() {
    if(this.floor)
        return;

    let R = this.R = 6 * this.size.diam;
    var floorGeometry = new THREE.PlaneGeometry(2*R, 2*R);
    var floorMaterial = new THREE.MeshStandardMaterial({
            color: 0xFEFEFE,
            metalness: 0.0,
            roughness: 0.0,
            normalMap: this.createFloorTexture(64, Math.floor(R/2)),
        });
    this.floor = new THREE.Mesh(floorGeometry, floorMaterial);
    this.floor.receiveShadow = true;
    this.roomObject.add(this.floor);
    this.floor.rotation.x = -Math.PI/2;
    this.repositionFloor(0.001); // -0.001 to avoid floor clipping issues on large models.
}

Scene.prototype.createFloorTexture = function(size, repeats) {
    if(this.FloorTexture)
        return this.FloorTexture;

    let canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;

    let ctx = canvas.getContext("2d");
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, size, size);

    const M = size/2;
    const EDGE = 0.5;
    let toColor = x => 128 + Math.round(127*x);

    for(let y = 0; y < size; y++) {
        let Y = (y < M) ? y*2 : (y-M)*2;
        for (let x = 0; x < size; x++) {
            let X = y < M ? x : (x+M > size ? x+M-size : x+M);

            let dx = (M-X)/M, dy = (M-Y)/M;
            let D = dx*dx + dy*dy;
            if(D > 1) {
                continue;
            }
            let DD = 1-D;
            if(DD < EDGE) { // Blend back to blue: dx/dy -> 0 as EDGE -> DD -> 0
                dx *= 1-(EDGE-DD)/EDGE;
                dy *= 1-(EDGE-DD)/EDGE;
            }
            
            let dz = Math.sqrt(1 - dx*dx - dy*dy);//Math.asin(dy);

            ctx.fillStyle = 'rgb(' + toColor(dx) + ',' + toColor(dy) + ',' + toColor(dz) + ')';
            ctx.fillRect(x, y, 1, 1);
        }
    }

    let texture = new THREE.Texture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeats, repeats);
    texture.needsUpdate = true; // Otherwise canvas will not be applied.
    // document.body.appendChild(canvas);
    return Scene.FloorTexture = texture;
}

Scene.prototype.createTopButtons = function() {
    if(this.topButtonsHolder)
        return this.topButtonsHolder;

    let self = this;

    this.topButtonsHolder = document.createElement('div');
    this.topButtonsHolder.setAttribute('id', 'scene_top_buttons_holder');
    this.parentElement.appendChild(this.topButtonsHolder);

    // Color Button:
    if(this.color === 16) {
        const colorPicker = new ColorPicker(selectedColor => {
            console.log('Color selected: ' + selectedColor);
            self.color = selectedColor;
            self.mc.overwriteColor(selectedColor);
            colorPicker.decorateEle(colorButton, Colors[selectedColor], selectedColor);
            self.onWindowResize(); // Re-render
        });
        const colorButton = colorPicker.createButton();
        this.topButtonsHolder.append(colorButton);
    }

    return this.topButtonsHolder;
}

Scene.prototype.init = function() {
    if(this.initialized)
        throw new Error("Scene has already been initialized!");
    this.initialized = true;

    const self = this;
    window.addEventListener('resize', () => self.onWindowResize(), false);

    let ldrLoader; // Three.js loader for LDraw models
    let animationID;
    let onLoad = function() {
        let taskList = [];
        ldrLoader.generate(self.color, self.mc, taskList);

        self.build();
        self.buildFloor();
        self.createTopButtons();

        let taskListIdx = 0;
        function animateConstruction() {
            animationID = requestAnimationFrame(animateConstruction);
            if(taskListIdx >= taskList.length) {
                //self.mc.updateMeshVisibility(); // Hide lines
                Colors.loadTextures(() => self.render()); // Ensure that we repaint when textures are loaded.
                cancelAnimationFrame(animationID);
                self.onWindowResize(); // Render
                return; // Done.
            }

            let animationStartTime = new Date();
            while((new Date()-animationStartTime) < 3 && taskListIdx < taskList.length) {
                taskList[taskListIdx++]();
            }

            self.repositionFloor(0.001); // Ensure the floor is placed just below the model - in case it has increased in size since previous frame.
        }
        self.onWindowResize(); // Render
        animateConstruction();
    }

    Studs.makeGenerators('', 0, 2); // 0 for lines is ignored. 2 for logo on texture.

    function readyForStuds() {
        Studs.setStuds(ldrLoader, 0, 2, onLoad);
    }

    ldrLoader = new LDRLoader(readyForStuds, null, this.options);
    ldrLoader.load(this.model);
}

export { Scene };