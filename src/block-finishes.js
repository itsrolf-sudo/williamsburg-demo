// World-space relief keeps the measured brick and mortar scale consistent across
// differently sized façade elevations. The painted elevation supplies the brick bond.
export function masonryFinish(mat, hook, height, mural) {
  hook(mat, "masonry-weather-" + mural, (s) => {
    s.uniforms.masonryRelief = { value: height };
    s.vertexShader =
      "varying vec3 masonryPoint;\nvarying vec3 masonryAxis;\n" +
      s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nmasonryPoint=(modelMatrix*vec4(position,1.)).xyz; masonryAxis=mat3(modelMatrix)*normal;",
    );
    s.fragmentShader =
      "varying vec3 masonryPoint; varying vec3 masonryAxis;uniform sampler2D masonryRelief;\n" +
      s.fragmentShader;
    s.fragmentShader = s.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      vec2 course=vec2(abs(masonryAxis.x)>.5?masonryPoint.z:masonryPoint.x,masonryPoint.y);
      vec3 wall=texture2D(masonryRelief,course*vec2(.39,.42)).rgb;
      vec3 patina=texture2D(masonryRelief,course*vec2(.17,.033)+vec2(.28,.17)).rgb;
      float worn=(1.-smoothstep(.28,.95,masonryPoint.y))*(.45+.55*patina.b);
      float damp=smoothstep(.42,.75,patina.b)*(1.-smoothstep(2.1,8.7,masonryPoint.y));
      float nearWall=1.-smoothstep(18.,43.,length(vViewPosition));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.66,.64),worn*.56+damp*.26);
      diffuseColor.rgb*=1.+(wall.r-.53)*nearWall*${mural ? ".25" : ".36"};
      diffuseColor.rgb+=vec3(.05,.036,.023)*worn*wall.b;`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      vec3 axisU=dFdx(-vViewPosition),axisV=dFdy(-vViewPosition);
      vec3 tu=cross(axisV,normal),tv=cross(normal,axisU);
      float determinant=dot(tu,axisU);
      vec2 reliefSlope=vec2(dFdx(wall.r),dFdy(wall.r))*.012*nearWall;
      normal=normalize(normal-sign(determinant)*(tu*reliefSlope.x+tv*reliefSlope.y)/max(1e-7,abs(determinant)));`,
    );
    s.fragmentShader = s.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(.90+.2*wall.g)-damp*.14,.49,.99);",
    );
  });
}
