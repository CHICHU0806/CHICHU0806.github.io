#version 300 es
precision highp float;
in vec3 position;
in vec3 normal;
in vec3 localPoint;
flat in vec2 surface;
out vec4 color;

float stripe(float d, float width) {
    float pixel = max(.0001, fwidth(d));
    return 1.0 - smoothstep(width - pixel * .45, width + pixel * .45, abs(d));
}

// A compact studio environment. Broad softboxes define the curvature, narrow
// strips catch the bevels, and the dark band separates their reflections.
vec3 studio(vec3 r) {
    float above = smoothstep(-.26, .42, r.y);
    vec3 light = mix(vec3(.31,.28,.42), vec3(.86,.85,1.), above);
    light -= .25 * exp(-38. * pow(abs(r.y + .08), 2.));
    light += .51 * exp(-15. * pow(abs(r.y + .78), 2.));
    float panel = r.x + .34 * r.y;
    light += .70 * exp(-60. * pow(abs(panel + .34),2.));
    light += .38 * exp(-160. * pow(abs(panel - .5),2.));
    light -= .18 * exp(-120. * pow(abs(panel + .59),2.));
    light += .72 * smoothstep(.68,.97,dot(r, normalize(vec3(-.8, .85, .18))));
    light += vec3(.96,.93,.82) * smoothstep(.81,.995,dot(r, normalize(vec3(.97, .36, -.35))));
    light += .52 * smoothstep(.87,.999,dot(r, normalize(vec3(-.6, -.8, -.62))));
    light += .55 * smoothstep(.93,.999,dot(r, normalize(vec3(.55, -.29, .69))));
    return light;
}

void main() {
    vec3 n = normalize(normal);
    vec3 eye = normalize(vec3(0.,0.,6.) - position);
    vec3 r = reflect(-eye, n);
    vec3 light = studio(r);
    float rim = pow(1. - clamp(dot(n,eye), 0., 1.), 3.);
    float key = clamp(.49 + .5 * dot(n, normalize(vec3(-.45,.9,.52))), 0., 1.);
    float depth = smoothstep(-1.33, 1.13, position.z);

    vec3 violet = vec3(.30,.137,.51);
    vec3 purple = vec3(.45,.267,.67);
    vec3 gold = vec3(1.,.75,.34);
    vec3 black = vec3(.12,.08,.18);
    int material = int(surface.x);
    vec3 base = material == 1 ? gold : material == 2 ? purple : material == 3 ? black : violet;
    float metallic = material == 1 ? .82 : .54;
    vec3 shaded = base * (.26 + key * .59) * (1. - metallic);
    shaded += mix(base, vec3(1.), .075 + rim * .55) * light * metallic;
    shaded += .19 * smoothstep(.94,1.66,light) + rim * .12;
    shaded *= .77 + .23 * depth;
    shaded += .075 * max(position.y + .15, 0.) * vec3(.98,.86,1.);

    // Scale markings, inlays and concentric machining on the turning parts.
    float radius = length(localPoint.xy);
    float angle = atan(localPoint.y, localPoint.x) / 6.2831853;
    float z = abs(localPoint.z);
    float ticks = stripe(fract(angle * 144. + .5) - .5, .075);
    float major = stripe(fract(angle * 24. + .5) - .5, .025);
    vec3 ink = mix(vec3(.78,.54,.21), vec3(1.,.93,.71), .5 * light + .18);
    int part = int(surface.y);
    if (part == 1) {
        float marks = max(ticks * smoothstep(1.192,1.204,radius),major * smoothstep(1.173,1.19,radius));
        marks *= smoothstep(.081,.083,z) * (1. - smoothstep(1.229,1.235,radius));
        float inlay = stripe(z - .044, .0045) * smoothstep(1.238,1.247,radius);
        shaded = mix(shaded, ink, max(marks,inlay) * .95);
    } else if (part == 2) {
        shaded *= 1. - stripe(radius - .948, .003) * .4;
    } else if (part == 3) {
        shaded = mix(shaded, ink, stripe(z, .006) * smoothstep(.74,.75,radius));
    } else if (part == 4) {
        float lines = stripe(z - .071, .006) * smoothstep(.48,.49,radius);
        vec2 hole = vec2(radius - .415, (fract(angle * 8. + .5) - .5) * .326);
        float d = length(hole);
        float face = smoothstep(.11,.12,z);
        float screws = (1. - smoothstep(.013,.019,d)) * face;
        float inset = (1. - smoothstep(.020,.028,d)) * face;
        shaded = mix(shaded, black, inset);
        shaded = mix(shaded, ink, max(lines, screws));
        float cuts = stripe(fract(angle * 72. + .5) - .5, .094) * (1. - smoothstep(.039,.05,z));
        shaded *= 1. - .45 * cuts;
    } else if (part == 5) {
        shaded *= .92 + .05 * sin(radius * 540.);
    }
    color = vec4(shaded, 1.);
}
