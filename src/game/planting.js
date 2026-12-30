// Reuse the four scales of the smoke field. The cutout, branch gaps and
// colour variation all move with the branch, including on a fallen tree.
export const planting=`
  }else if(id==9.) {
    vec4 leaf=texture(leaves,uv);
    vec4 clusters=texture(turbulence,uv*1.43+vec2(.16,.29)*seed)-.5;
    float facing=clamp(abs(dot(N,V)),0.,1.);
    float side=1.-facing;
    float rim=smoothstep(.22,.49,length(uv-.5));
    float detail=1.-smoothstep(24.,86.,dist);
    float openings=dot(clusters.gba,vec3(.48,.62,.56));
    // Preserve holes between sprays in front of backlit gaps.
    float holes=smoothstep(.03,.24,clusters.b+.33*clusters.a);
    float coverage=leaf.a+.89*openings-.23*(1.-holes)*detail;
    if(coverage<.45+.076*detail+(.14*rim+.25*side*side)*(.61+.39*detail))discard;

    // Keep the veins, twigs and pale tips in the original canopy image.
    // The species colour belongs to the whole tree, even at the far LOD.
    float value=dot(leaf.rgb,vec3(.29,.58,.13));
    float tips=smoothstep(.31,.73,value+.19*clusters.g);
    float gold=clamp((base.r-.33)*3.94+.28*clusters.r+.18*tips,0.,1.);
    vec3 dye=mix(vec3(.622,.893,.653),vec3(.89,.873,.553),gold);
    vec3 foliage=mix(value*dye,leaf.rgb,.169);
    foliage*=.91+.061*seed+.43*clusters.r+.24*clusters.b;

    // The underside picks up cool, diffuse fill. Thin, backlit edges
    // transmit more light than the layers near the core of each bough.
    float exposure=smoothstep(-.86,.94,N.y+.44*clusters.g);
    float wrap=clamp(.32+.68*dot(N,sun)+.32*clusters.b,0.,1.);
    float thin=clamp(.26+.36*rim+.38*side-.64*openings,0.,1.);
    float through=pow(max(0.,dot(-V,sun)),4.)*thin;
    vec3 fill=mix(vec3(.364,.41,.474),vec3(.713,.776,.828),exposure);
    fill*=1.-.104*climate.x+.061*climate.y;
    float beam=climate.w*shadowFactor;
    vec3 direct=warmth*beam*(.57*wrap+vec3(1.,.876,.46)*through);
    c=foliage*(fill+direct)*(.84+.23*tips+.106*thin);
    // A broad sheen after rain, strongest on sky-facing waxy leaves.
    c+=vec3(.74,.87,1.)*climate.z*exposure*(.017+.046*side*side)*(.54+tips);
`

export const turf=`
  }else if(id==33.){
    // Long patches and much finer clumps share the same two filtered
    // samples on every quality setting. Fade the blade pattern naturally
    // in the mip chain instead of drawing individual grass blades.
    vec4 meadow=texture(turbulence,w.xz*.079)-.5;
    vec4 tuft=texture(turbulence,w.xz*vec2(1.83,.77)+.069*meadow.ba)-.5;
    vec2 border=min(uv,1.-uv);
    float worn=1.-smoothstep(.0,.028,min(border.x,border.y)+.015*meadow.b+.012*tuft.g);
    float dry=smoothstep(-.03,.42,meadow.r+.54*meadow.g+.33*meadow.a+.24*worn);
    vec3 blade=mix(base*vec3(.73,.88,.766),vec3(.548,.505,.304),dry);
    blade=mix(blade,vec3(.334,.261,.182),worn*(.34+.42*dry));
    float cut=abs(fract(w.x*.34+.029*meadow.b)-.5);
    float stripe=smoothstep(.21,.29,cut)*(1.-smoothstep(20.,61.,dist));
    float weave=dot(tuft,vec4(.19,.26,.45,.62));
    blade*=clamp(.957+.32*meadow.g+.19*meadow.b+weave+.35*grain+.064*stripe,.41,1.56);
    c=blade*diffuse*(1.-.14*climate.z);
    float sheen=pow(max(0.,1.-abs(V.y)),3.);
    c+=vec3(.032,.046,.048)*sheen*(.64+.81*climate.z)*max(0.,N.y);
`
