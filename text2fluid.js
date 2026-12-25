// TextShape — turns text into particle spawn positions for the fluid sim
// Renders text to an offscreen canvas, samples lit pixels, maps them into
// world space [0..GRID_X, 0..GRID_Y, 0..GRID_Z] as a thin 3D slab.
(function () {
    'use strict';

    var GRID_WIDTH = 40, GRID_HEIGHT = 20, GRID_DEPTH = 20;

    function sampleText(text, maxPoints) {
        var canvas = document.createElement('canvas');
        canvas.width = 1200;
        canvas.height = 300;
        var ctx = canvas.getContext('2d');

        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // fit text into the canvas with padding
        var fontSize = 200;
        ctx.font = '700 ' + fontSize + 'px Asap, Arial, sans-serif';
        var metrics = ctx.measureText(text);
        if (metrics.width > canvas.width - 40) {
            fontSize = Math.floor(fontSize * (canvas.width - 40) / metrics.width);
            ctx.font = '700 ' + fontSize + 'px Asap, Arial, sans-serif';
        }
        ctx.fillStyle = '#fff';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 20, canvas.height / 2);

        // sample lit pixels
        var imageData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        var points = [];
        var step = 2;
        for (var y = 0; y < canvas.height; y += step) {
            for (var x = 0; x < canvas.width; x += step) {
                var i = (y * canvas.width + x) * 4;
                if (imageData[i] > 128) {
                    points.push([x, y]);
                }
            }
        }

        if (points.length === 0) return [];

        // bounding box of the drawn text
        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (var i = 0; i < points.length; ++i) {
            minX = Math.min(minX, points[i][0]); maxX = Math.max(maxX, points[i][0]);
            minY = Math.min(minY, points[i][1]); maxY = Math.max(maxY, points[i][1]);
        }

        // target world-space footprint: centered, filling the grid
        var targetWidth = GRID_WIDTH * 0.9;
        var targetHeight = GRID_HEIGHT * 0.85;
        var scaleX = targetWidth / (maxX - minX);
        var scaleY = targetHeight / (maxY - minY);
        var scale = Math.min(scaleX, scaleY); // keep aspect ratio

        var worldX0 = (GRID_WIDTH - (maxX - minX) * scale) / 2;
        var worldY0 = (GRID_HEIGHT - (maxY - minY) * scale) / 2;

        var depthCenter = GRID_DEPTH / 2;
        var depthHalf = 1.4; // thin slab so the word reads in 3D

        var world = [];
        for (var i = 0; i < points.length; ++i) {
            var px = points[i][0], py = points[i][1];
            world.push([
                worldX0 + (px - minX) * scale,
                worldY0 + (maxY - py) * scale, // flip: canvas y-down -> world y-up
                depthCenter + (Math.random() * 2 - 1) * depthHalf
            ]);
        }

        // match the sim's exact particle count: sample down or repeat with jitter
        var result = [];
        if (world.length >= maxPoints) {
            for (var i = 0; i < maxPoints; ++i) {
                var p = world[Math.floor(Math.random() * world.length)];
                result.push([p[0], p[1], p[2]]);
            }
        } else {
            for (var i = 0; i < maxPoints; ++i) {
                var p = world[i % world.length];
                result.push([
                    p[0] + (Math.random() * 2 - 1) * 0.15,
                    p[1] + (Math.random() * 2 - 1) * 0.15,
                    p[2] + (Math.random() * 2 - 1) * 0.15
                ]);
            }
        }
        return result;
    }

    window.TextShape = { getParticlePositions: sampleText };
}());
