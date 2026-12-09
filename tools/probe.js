function bakeProbe(renderer,scene){
  const target=new T.WebGLCubeRenderTarget(192,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const probe=new T.CubeCamera(.15,850,target);probe.position.set(.85,3.55,-12.8);probe.update(renderer,scene);
  const out=new T.WebGLRenderTarget(768,384,{depthBuffer:false,type:T.UnsignedByteType});
  const shader=new T.ShaderMaterial({uniforms:{cube:{value:target.texture}},depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 uv0;void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform samplerCube cube;varying vec2 uv0;void main(){
      float az=(uv0.x-.5)*6.2831853,el=(uv0.y-.5)*3.14159265;vec3 dir=vec3(cos(az)*cos(el),sin(el),sin(az)*cos(el));
      vec3 rgb=textureCube(cube,dir).rgb;float ex=ceil(log2(max(.00001,max(rgb.r,max(rgb.g,rgb.b)))));
      gl_FragColor=vec4(clamp(rgb*exp2(-ex)*256./255.,0.,1.),(ex+128.)/255.);
    }`});
  const tempScene=new T.Scene(),geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));const plane=new T.Mesh(geom,shader);plane.frustumCulled=false;tempScene.add(plane);
  renderer.setRenderTarget(out);renderer.render(tempScene,new T.Camera());const pixels=new Uint8Array(768*384*4);renderer.readRenderTargetPixels(out,0,0,768,384,pixels);renderer.setRenderTarget(null);
  let data='';for(let i=0;i<pixels.length;i+=16384)data+=String.fromCharCode(...pixels.subarray(i,i+16384));
  target.dispose();out.dispose();shader.dispose();geom.dispose();return btoa(data);
}
