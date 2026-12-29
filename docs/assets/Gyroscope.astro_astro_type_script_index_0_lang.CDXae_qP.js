var{sin:e,cos:t,PI:n,hypot:r}=Math,i=2*n,a=n=>[1,0,0,0,t(n),e(n),0,-e(n),t(n)],o=n=>[t(n),0,-e(n),0,1,0,e(n),0,t(n)],s=n=>[t(n),e(n),0,-e(n),t(n),0,0,0,1];function c(e,...t){return t.reduce((e,t)=>t.map((n,r)=>{let i=r%3,a=r-i;return e[i]*t[a]+e[i+3]*t[a+1]+e[i+6]*t[a+2]}),e)}function l(r,i,a,o){let s=[];for(let c=0;c<4;c++){let l=c===0||c===3?i-o:r+o,u=c<2?a-o:-a+o;for(let r=0;r<=4;r++){let i=(c+r/4)*n/2;s.push([l+o*t(i),u+o*e(i)])}}return s}document.querySelectorAll(`.gyro`).forEach(function(u){let d=u.querySelector(`canvas`),f=u.querySelector(`svg`),p=u.querySelector(`figcaption`),m=u.querySelector(`[data-play]`),h=u.querySelector(`[data-reset]`),g=matchMedia(`(prefers-reduced-motion: reduce)`),_=function(u){let d=u.getContext(`webgl2`,{alpha:!0,antialias:!0,powerPreference:`low-power`});if(!d)return null;let f=d.createProgram();for(let[e,t]of[[d.VERTEX_SHADER,`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 direction;
layout(location=2) in vec2 type;
uniform mat3 pose;
uniform vec2 scale;
out vec3 position;
out vec3 normal;
out vec3 localPoint;
flat out vec2 surface;
void main() {
    normal = pose * direction;
    position = pose * point;
    localPoint = point;
    surface = type;
    float w = 1. - position.z / 6.;
    gl_Position = vec4(position.xy * scale, -position.z * .5, w);
}`],[d.FRAGMENT_SHADER,`#version 300 es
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
`]]){let n=d.createShader(e);d.shaderSource(n,t),d.compileShader(n),d.attachShader(f,n),d.deleteShader(n)}if(d.linkProgram(f),!d.getProgramParameter(f,d.LINK_STATUS))return console.warn(`陀螺仪着色器不可用`,d.getProgramInfoLog(f)),null;d.useProgram(f);let p=d.getUniformLocation(f,`pose`),m=d.getUniformLocation(f,`scale`),{vertices:h,indices:g,parts:_}=function(){let n=[],a=[],o=[];function s(){let e=o.at(-1),t=e?e.start+e.count:0;o.push({start:t,count:a.length-t})}function c(o,s,c=0,l=`z`,u=144){function d(e,t,n){return l===`x`?[n,e,t]:l===`y`?[t,n,e]:[e,t,n]}for(let l=0;l<o.length;l++){let[f,p]=o[l],[m,h]=o[(l+1)%o.length],g=r(m-f,h-p);if(!g||!f&&!m)continue;let _=(h-p)/g,v=(f-m)/g;for(let r=0;r<=u;r++){let o=i*r/u,l=t(o),g=e(o),y=d(_*l,_*g,v),b=n.length/8;n.push(...d(l*f,g*f,p),...y,s,c),n.push(...d(l*m,g*m,h),...y,s,c),r<u&&a.push(b,b+2,b+1,b+1,b+2,b+3)}}}function u(e,t,n,r,i){let a=Math.min(.008,(n-t)*.28);c([[r-a,t],[r,t+a],[r,n-a],[r-a,n],[0,n],[0,t]],i,0,e,36)}function d(e,t,n){for(let r of[-1,1]){function i(t,n,i,a){u(e,r>0?t:-n,r>0?n:-t,i,a)}i(t,n,.036,1),i(t,t+.045,.066,3),i(n-.15,n-.085,.06,1),i(n-.01,n+.023,.091,3),i(n+.022,n+.047,.079,1),i(n+.046,n+.053,.045,0),i(n+.052,n+.056,.022,1)}}return c(l(1.155,1.25,.083,.015),0,1,`z`,192),d(`x`,.983,1.25),s(),c(l(.923,1,.066,.012),1,2),d(`y`,.735,1),s(),c(l(.67,.75,.065,.013),2,3),d(`x`,.46,.75),u(`x`,-.65,.65,.034,1),s(),c(l(.335,.493,.122,.024),0,4),c(l(.308,.358,.126,.009),1),c(l(.098,.325,.046,.009),2,5),c(l(.03,.146,.156,.022),1),u(`z`,-.21,.21,.082,3),u(`z`,-.27,.27,.061,1),s(),{vertices:new Float32Array(n),indices:new Uint32Array(a),parts:o}}();d.bindBuffer(d.ARRAY_BUFFER,d.createBuffer()),d.bufferData(d.ARRAY_BUFFER,h,d.STATIC_DRAW),d.bindBuffer(d.ELEMENT_ARRAY_BUFFER,d.createBuffer()),d.bufferData(d.ELEMENT_ARRAY_BUFFER,g,d.STATIC_DRAW);for(let e=0;e<3;e++)d.vertexAttribPointer(e,e===2?2:3,d.FLOAT,!1,32,e*12),d.enableVertexAttribArray(e);return d.enable(d.DEPTH_TEST),d.enable(d.CULL_FACE),{resize(){let e=Math.min(2,Math.max(1.65,devicePixelRatio));u.width=Math.round(u.clientWidth*e),u.height=Math.round(u.clientHeight*e),d.viewport(0,0,u.width,u.height),d.uniform2f(m,u.height/u.width/1.43,1/1.43)},draw(t,r,i){d.clear(d.COLOR_BUFFER_BIT|d.DEPTH_BUFFER_BIT);let l=function(t,r,i){let l=c(o(r),a(i),s(.56),a(.8+.15*e(.36*t)),s(-.74+.18*e(.32*t))),u=c(l,a(-1.78+.18*e(.53*t))),d=c(u,o(1.35+.32*e(.45*t)));return[l,u,d,c(d,o(n/2),s(t*.78))]}(t,r,i);_.forEach(({start:e,count:t},n)=>{d.uniformMatrix3fv(p,!1,l[n]),d.drawElements(d.TRIANGLES,t,d.UNSIGNED_INT,e*g.BYTES_PER_ELEMENT)})}}}(d);if(!_)return;d.hidden=p.hidden=!1,f.style.display=`none`;let v=0,y=0,b=0,x=!g.matches,S=!1,C=0,w=0,T;function E(){_.draw(v,y,b)}function D(e){C=requestAnimationFrame(D);let t=e-w;t<1e3/30-1||(v+=Math.min(.06,t/1e3),w=e,E())}function O(){cancelAnimationFrame(C),x&&!T&&S&&!document.hidden&&(w=performance.now(),C=requestAnimationFrame(D))}function k(e){x=e,u.classList.toggle(`paused`,!x),m.title=x?`暂停动画`:`播放动画`,m.setAttribute(`aria-label`,m.title),O()}function A(){y=b=v=0,E()}d.addEventListener(`pointerdown`,e=>{e.isPrimary&&e.button===0&&(d.setPointerCapture(e.pointerId),T={x:e.clientX,y:e.clientY,id:e.pointerId},O())}),d.addEventListener(`pointermove`,e=>{if(!T||e.pointerId!==T.id)return;let t=Math.PI/d.clientHeight;y+=(e.clientX-T.x)*t,b+=(e.clientY-T.y)*t,T.x=e.clientX,T.y=e.clientY,E()}),d.addEventListener(`lostpointercapture`,()=>{T=void 0,O()}),d.addEventListener(`keydown`,e=>{switch(e.key){case`ArrowLeft`:y-=.13;break;case`ArrowRight`:y+=.13;break;case`ArrowUp`:b-=.13;break;case`ArrowDown`:b+=.13;break;case` `:k(!x);break;case`Home`:A();break;default:return}e.preventDefault(),E()}),m.addEventListener(`click`,()=>k(!x)),h.addEventListener(`click`,A),d.addEventListener(`dblclick`,A),g.addEventListener(`change`,()=>k(!g.matches)),document.addEventListener(`visibilitychange`,O),new ResizeObserver(()=>{_.resize(),E()}).observe(d),new IntersectionObserver(([e])=>{S=e.isIntersecting,O()}).observe(d),d.addEventListener(`webglcontextlost`,()=>{k(!1),d.hidden=p.hidden=!0,f.style.display=``}),k(x)});