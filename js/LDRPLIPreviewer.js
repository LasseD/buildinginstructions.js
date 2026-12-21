'use strict';

import * as THREE from 'three'

import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Colors } from './colors.js'
import { getScreenSize } from './LDRMeasurer.js'
import { BL } from './pli.js'

/*
  Icon: {x, y, width, height, mult, key, part, c, desc}
 */
let PliPreviewer = function(modelID, canvas, renderer) {
    if(!renderer) {
    	throw "Missing renderer for PliPreviewer";
    }
    this.modelID = modelID;
    this.canvas = canvas;
    this.renderer = renderer;
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000000);
    this.scene = new THREE.Scene(); // To add stuff to
    this.scene.background = new THREE.Color(0xFFFFFF);
    this.pliHighlighted = null; // Indicates highlighted part for preview.
    this.composer = null; // Set when there are parts that glow in the dark.
    this.visibilityAnimations = new Map();

    this.resetCameraPosition();
    this.subjectSize = 1;    
    this.controls = null;
}

PliPreviewer.prototype.enableControls = function() { 
    let self = this;
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.addEventListener('change',()=>self.render());
}

PliPreviewer.prototype.render = function() {
    if(this.composer !== null)
        this.composer.render();
    else
        this.renderer.render(this.scene, this.camera);
}

PliPreviewer.prototype.onResize = function() {
    if(!this.renderer)
        return; // Not shown yet.
    let [w, h] = getScreenSize();
    w *= 0.80;
    h -= 180;

    this.renderer.setSize(w, h);
    this.renderer.domElement.parentElement.style.width = w + "px";
    this.renderer.domElement.parentElement.style.height = h + "px";
    this.camera.left   = -w;
    this.camera.right  =  w;
    this.camera.top    =  h;
    this.camera.bottom = -h;

    if(this.showsSomething()) {
        this.composer = new THREE.EffectComposer(this.renderer);
        this.composer.addPass(new THREE.RenderPass(this.scene, this.camera));
        if(!this.pliHighlighted.pliMC.attachGlowPasses(w, h, this.scene, this.camera, this.composer))
            this.composer = null;
    }

    this.resetCameraZoom();
    this.render();
}

PliPreviewer.prototype.resetCameraZoom = function() {
    let sizeMin = Math.min(this.canvas.clientWidth, this.canvas.clientHeight);
    this.camera.zoom = sizeMin / this.subjectSize;
    this.camera.updateProjectionMatrix();
}

PliPreviewer.prototype.resetCameraPosition = function() {
    this.camera.position.set(10000, 7000, 10000);
    this.camera.lookAt(new THREE.Vector3());
    this.resetCameraZoom();
    this.render();
}

PliPreviewer.prototype.zoomIn = function() {
    if(!this.controls)
	    return;
    this.controls.dollyOut(1.2);
    this.render();
}

PliPreviewer.prototype.zoomOut = function() {
    if(!this.controls)
	    return;
    this.controls.dollyIn(1.2);
    this.render();    
}

PliPreviewer.prototype.setPart = function(pt, c) {
    this.clear();

    this.pliHighlighted = pt;
    this.scene.add(pt.mesh);

    pt.pliMC.overwriteColor(c);

    let b = pt.pliMC.boundingBox;
    let size = b.min.distanceTo(b.max) * 0.6;
    this.subjectSize = size;
    this.onResize();    
}
 
PliPreviewer.prototype.clear = function() {
    if(this.showsSomething()) {
        this.scene.remove(this.pliHighlighted.mesh);        
        this.pliHighlighted = null;
    }
}

PliPreviewer.prototype.showsSomething = function() {
    return this.pliHighlighted !== null;
}

PliPreviewer.prototype.setPreviewVisibility = function(visible, duration) {
    let elements = document.querySelectorAll('#preview_holder, #preview_background, #preview');
    elements.forEach(element => {
        let currentOpacity = getComputedStyle(element).opacity;
        let isVisible = getComputedStyle(element).display !== 'none';
        let animation = this.visibilityAnimations.get(element);
        if(animation) {
            animation.cancel();
        }

        if(!animation && visible === isVisible) {
            return;
        }

        let targetOpacity = visible ? getComputedStyle(element).opacity : 0;
        let startOpacity = isVisible ? currentOpacity : 0;
        if(visible) {
            element.style.display = 'block';
        }
        animation = element.animate(
            [{opacity: startOpacity}, {opacity: targetOpacity}],
            {duration: duration, fill: 'forwards'}
        );
        this.visibilityAnimations.set(element, animation);
        animation.onfinish = () => {
            if(this.visibilityAnimations.get(element) === animation) {
                if(!visible) {
                    element.style.display = 'none';
                }
                animation.cancel();
                this.visibilityAnimations.delete(element);
            }
        };
    });
}
 
PliPreviewer.prototype.showPliPreview = function(icon) {
    if(icon) {
        let c = icon.c;
        let color = Colors[c];

        // Update description:
        let nameEle = document.getElementById('preview_info_name');
        let partIdNoDat = icon.partID.slice(0, -4);
        if(partIdNoDat.startsWith('pli_')) {
            partIdNoDat = partIdNoDat.substring(4);
        }
        let partIdBricklink;
        let blVisibility = 'hidden';
        if(BL && BL.hasOwnProperty(partIdNoDat)) {
            partIdBricklink = BL[partIdNoDat];
            blVisibility = 'visible';
        }
        else {
            partIdBricklink = partIdNoDat;
        }
        let desc = icon.desc || partIdNoDat;
        nameEle.innerHTML = desc + " (" + partIdNoDat + ")";
        let blA = document.getElementById('preview_info_bl_link');
        if(color.bricklink_name) {
            blA.setAttribute('href', 'https://www.bricklink.com/catalogItemIn.asp?P=' + partIdBricklink + '&c=' + color.bricklink_id + '&in=A');
        }
        else {
            blA.setAttribute('href', 'https://www.bricklink.com/catalogItem.asp?P=' + partIdBricklink);
        }
        
        let bhA = document.getElementById('preview_info_bh_link');
        
        if(icon.inlined && !isNaN(icon.inlined)) {
            bhA.setAttribute('href', "../p/part.php?user_id=" + icon.inlined + "&id=" + encodeURI(partIdNoDat));
            blA.style.visibility = blVisibility;
        }
        else if(!(icon.ldraw_org && !icon.ldraw_org.startsWith('Unofficial_')) && (icon.inlined === undefined || icon.inlined === 'undefined')) {
            bhA.setAttribute('href', "../p/part.php?from=" + this.modelID + "&id=" + encodeURI(partIdNoDat));
            blA.style.visibility = blVisibility;
        }
        else {
            bhA.setAttribute('href', '../p/' + partIdNoDat);
            blA.style.visibility = "visible";
        }
        
        document.getElementById('preview_info_color_ldraw').innerHTML = color.name + " (" + c + ")";
        document.getElementById('preview_info_color_lego').innerHTML = color.lego_name ? (color.lego_name + " (" + color.lego_id + ")") : 'Unknown official LEGO color';
        document.getElementById('preview_info_id_bricklink').innerHTML = partIdBricklink;
        document.getElementById('preview_info_color_bricklink').innerHTML = color.bricklink_name ? (color.bricklink_name + " (" + color.bricklink_id + ")") : 'Unknown Bricklink color';
    }
    
    let fadeInTime = 400;
    this.setPreviewVisibility(true, fadeInTime);
}

PliPreviewer.prototype.hidePliPreview = function() {
    // Hack to ensure it works on Android:
    let [w, h] = getScreenSize();
    this.renderer.setSize(w, h, true);

    this.clear();
    let fadeOutTime = 400;
    this.setPreviewVisibility(false, fadeOutTime);
}

export { PliPreviewer }
