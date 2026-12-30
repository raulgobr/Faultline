// Part of the surface pass. Keep the driver's depth-tested cabin and reuse
// the same reflection probe, including on the lower detail traffic meshes.
export const vehicleFinish = `
  }else if(id==19.||id==21.||id==22.){
    float line=id==22.?length(uv-.5)*13.:local.y*8.;
    if(id==21.)line=uv.y*5.;
    float width=max(.001,fwidth(line));
    float groove=lineAA(abs(fract(line)-.5),.107,min(.36,width*.54));
    groove=mix(groove,.214,smoothstep(.22,.8,width));
    if(id==21.){
      // The tread turns with the axle. Fade the grooves to their mean
      // coverage when a row of blocks becomes smaller than a pixel.
      float shoulder=abs(uv.y-.5);
      float blocks=uv.x*52.+shoulder*9.;
      float footprint=max(.001,fwidth(blocks));
      float tread=lineAA(abs(fract(blocks)-.5),.095,min(.38,footprint*.55));
      tread=mix(tread,.19,smoothstep(.24,.87,footprint));
      float band=1.-smoothstep(.275,.435,shoulder);
      float cuts=band*max(groove,.86*tread);
      float grazing=pow(max(0.,1.-abs(dot(N,V))),3.);
      float rubber=1.-.49*cuts-.097*band-.16*climate.z;
      c=(c*.92+vec3(.029,.031,.034)*(.47+.53*up))*rubber;
      c+=vec3(.074,.083,.094)*grazing*(1.+.63*climate.z);
      c+=warmth*climate.w*shadowFactor*pow(spec,29.)*(.058+.14*climate.z)*rubber;
    }else{
      c*=.93-.54*groove+grain*.36;
    }
  }else if(id==27.) {
    // Soft ground bounce under the canopy. Stretch fine grain along
    // the local axis so the bark stays attached to a falling branch.
    float furrow=noise2(uv*vec2(.162,.069))-.322;
    c+=base*vec3(.136,.117,.096)*(1.-.82*NoL*shadowFactor);
    c*=clamp(1.03+grain*1.12+furrow*2.35,.55,1.39);
  }else if(id==6.||id==8.||id==20.||id==23.||id==24.||id==25.||id==26.){
    float grazing=max(0.,1.-abs(dot(N,V)));
    float fresnel=grazing*grazing*grazing;
    if(device<.5){
      float film=fresnel*grazing*grazing;
      vec3 direct=warmth*climate.w*shadowFactor;
      float rough=id==8.?1.1:id==20.?1.65:3.;
      vec3 env=environment(R,w,rough+smoothstep(14.,55.,dist)*1.6);
      if(id==20.){
        // Blend paint and clear coat in approximate linear light. A
        // down-facing reflection sees asphalt below the city panorama.
        vec3 road=vec3(.159,.169,.18)*(1.-climate.z*.21)+direct*.056;
        env=mix(road,env,smoothstep(-.4,.015,R.y));
        float coat=.049+.025*climate.z+.67*film;
        vec3 paint=base*(.909*diffuse+vec3(.077,.071,.061));
        c=sqrt(mix(paint*paint,env*env,coat));
        // A broad metallic lobe under the tighter highlight keeps
        // pressed edges and the bent normals of a crushed fender legible.
        float pearl=pow(spec,21.);
        float gloss=pearl*pearl*pearl;
        c+=direct*(base*.215*pearl+.153*gloss+.96*gloss*gloss*gloss);
        reflectivity=.099+.055*climate.z+.29*fresnel;
      }else if(id==8.){
        if(seed==2.){
          vec3 inside=base*.71+vec3(.019,.028,.036)*smoothstep(-.2,.22,local.y);
          if(tint.a>=15000.){
            vec4 occupantColor=occupant();
            float visibility=occupantColor.a*(1.-smoothstep(10.,20.,dist));
            inside=mix(inside,occupantColor.rgb*vec3(.69,.718,.728),visibility);
          }
          // Windscreen tint and rear heater wires follow the cabin shell.
          float heater=local.y*21.;
          float span=max(.001,fwidth(heater));
          float wire=lineAA(abs(fract(heater)-.5),.018,min(.33,span*.55));
          wire*=smoothstep(.27,.58,face.z)*(1.-smoothstep(.12,.48,span));
          inside=mix(inside,vec3(.34,.214,.141),wire*.42);
          inside*=mix(vec3(1.),vec3(.64,.8,.83),smoothstep(.146,.27,local.y));
          float pane=.065+.025*climate.z+.72*film;
          c=sqrt(mix(inside*inside,env*env,pane));
          reflectivity=.118+.37*fresnel;
        }else{
          c=base*.42+env*(.31+fresnel*.38);
          reflectivity=.23+fresnel*.36;
          if(seed==3.&&abs(face.z)>.9){
            if(abs(uv.x-.5)<.479&&abs(uv.y-.52)<.463)discard;
            c=vec3(.102,.116,.128)+env*.113;
          }
        }
        c+=direct*pow(spec,148.)*.83;
      }else{
        if(id==6.){
          // Bright alloy and dark anodized trim share this material.
          float polish=smoothstep(.24,.71,dot(base,vec3(.3,.57,.13)));
          c=c*(.83-.18*polish)+env*(.15+.27*polish+.28*fresnel);
          reflectivity=.092+.112*polish+.19*fresnel;
        }
        if(id==26.)c*=.24+.76*step(.48,fract(uv.x*9.+uv.y*1.8));
        c+=direct*pow(spec,68.)*.65;
      }
    }
`
