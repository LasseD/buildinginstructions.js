'use strict';

import * as THREE from 'three'
import { Colors } from './colors.js'

/**
 * @author Lasse Deleuran | c-mt.dk and brickhub.org
 * LDR Specification: http://www.ldraw.org/documentation/ldraw-org-file-format-standards.html
 *
 * The color picker allows the user to select an LDraw color.
 */
let ColorPicker = function (onColorSelected, showOnlyAbsColors = false) {
    let self = this;
    this.onColorSelected = onColorSelected;

    // Create color picker HTML elements:
    this.colorPickerBackground = document.createElement('div');
    this.colorPickerBackground.id = 'color_picker_background';
    this.colorPickerBackground.classList.add('color-picker-overlay');
    this.colorPickerBackground.addEventListener('transitionend', event => {
        if (event.target === this.colorPickerBackground && event.propertyName === 'opacity' &&
            !this.colorPickerBackground.classList.contains('is-visible') &&
            getComputedStyle(this.colorPickerBackground).opacity === '0') {
            this.colorPickerBackground.style.display = 'none';
        }
    });
    document.body.appendChild(this.colorPickerBackground);

    function addColorElement(color, i) {
        if (showOnlyAbsColors) { // No special materials - only ABS and normal trans:
            if (i === 16 ||
                i === 24 ||
                !color.hasOwnProperty('edge') ||
                color.hasOwnProperty('material') ||
                color.hasOwnProperty('luminance')) {
                return;
            }
        }

        let colorContainer = document.createElement('span');
        colorContainer.setAttribute('class', 'color_container');
        colorContainer.setAttribute('background-color', '#ffffff');
        self.colorPickerBackground.append(colorContainer);

        let colorEle = document.createElement('span');
        colorEle.setAttribute('class', 'color_ele');
        colorContainer.append(colorEle);

        self.decorateEle(colorEle, color, i);

        colorEle.c = i;
        colorEle.addEventListener('click', function (event) {
            event.preventDefault();
            event.stopPropagation();
            self.hideColorPicker();
            onColorSelected(colorEle.c);
        }, false);
    }
    Colors.forEach(addColorElement);
}

ColorPicker.prototype.decorateEle = function (colorEle, color, i) {
    colorEle.style.backgroundColor = Colors.int2Hex(color.value);
    let contrastVector = Colors.getHighContrastColor4(i);
    let contrastColor = new THREE.Color(contrastVector.x, contrastVector.y, contrastVector.z);
    colorEle.style.color = '#' + contrastColor.getHexString();
    colorEle.innerHTML = i;

    // Tooltip for color information:
    colorEle.title = `${i}`;
    if (color.hasOwnProperty('name')) {
        const nameWithSpaces = color.name.replace(/_/g, ' ');
        colorEle.title += `\n${nameWithSpaces}`;
        if (nameWithSpaces !== color.name)
            colorEle.title += `\n(${color.name})`;
    }
}

ColorPicker.prototype.showColorPicker = function () {
    if (getComputedStyle(this.colorPickerBackground).display === 'none') {
        this.colorPickerBackground.style.display = 'block';
        getComputedStyle(this.colorPickerBackground).opacity; // Resolve the initial opacity before transitioning.
    }
    this.colorPickerBackground.classList.add('is-visible');
}

ColorPicker.prototype.hideColorPicker = function () {
    this.colorPickerBackground.classList.remove('is-visible');
    if (getComputedStyle(this.colorPickerBackground).opacity === '0')
        this.colorPickerBackground.style.display = 'none';
}

ColorPicker.prototype.createButton = function () {
    let self = this;
    let button = document.createElement('span');
    button.id = 'color_picker_button';
    button.setAttribute('class', 'editor_button');

    button.addEventListener('click', () => self.showColorPicker());

    // Icon:
    button.innerHTML = `
    <svg viewBox = "0 0 100 100" version="1.1">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="100%" y2="100%">
            <stop stop-color="red" offset="0%"/>
            <stop stop-color="orange" offset="20%"/>
            <stop stop-color="yellow" offset="40%"/>
            <stop stop-color="green" offset="60%"/>
            <stop stop-color="blue" offset="80%"/>
            <stop stop-color="violet" offset="100%"/>
        </linearGradient>
      </defs>
      <circle cx="50" cy="49" r="49" fill="url(#g)"/>
    </svg>`;

    return button;
}

export { ColorPicker }