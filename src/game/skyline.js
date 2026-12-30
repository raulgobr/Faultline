// Far-shore masonry, strip-window offices and glazed towers. One instance
// per building mass. The floor grid stays continuous across setbacks.
export const skyline=`
  }else if(id==5.){
    float style=floor(seed),lot=fract(seed);
    vec2 border=min(uv,1.-uv);
    if(abs(face.y)>.7){
      vec2 sheet=local.xz*.22;
      vec2 seam=abs(fract(sheet)-.5);
      float roofTone=noise21(floor(sheet)+lot);
      float edge=1.-smoothstep(.009,.028,min(border.x,border.y));
      float tar=.83+roofTone*.12+grain*.19-.095*smoothstep(.43,.5,max(seam.x,seam.y));
      c=mix(vec3(.305,.32,.334)*tar,vec3(.56,.56,.535),edge)*diffuse;
      c+=warmth*shadowFactor*climate.w*climate.z*.19*pow(spec,14.);
    }else{
      bool brickwork=style==3., masonry=style>=2.&&style<=4.;
      bool stripe=style==1.||style==4.;
      float pitch=(brickwork?2.54:style==2.?2.31:style==5.?1.61:2.06)+lot*.42;
      float level=(brickwork?3.04:style==4.?3.32:3.71)+lot*.44;
      float along=abs(face.z)>.5?local.x:local.z;
      vec2 grid=vec2(along/pitch+.5,(w.y+.21)/level);
      vec2 pixel=max(fwidth(grid),vec2(.002)),cell=floor(grid);

      // Integrate the opening over a whole pixel. Even a shallow view
      // across several bays retains the correct glass-to-wall ratio.
      float pier=brickwork?.211:style==2.?.154:style==5.?.096:stripe?.057:.026;
      float sill=brickwork?.152:stripe?.198:style==2.?.091:.064;
      vec2 inset=vec2(pier,sill),opening=1.-2.*inset;
      vec2 a=grid-.5*pixel,b=grid+.5*pixel;
      vec2 pane=((floor(b)-floor(a))*opening+clamp(fract(b)-inset,vec2(0.),opening)
        -clamp(fract(a)-inset,vec2(0.),opening))/pixel;
      pane=mix(clamp(pane,0.,1.),opening,smoothstep(vec2(.38),vec2(.96),pixel));
      float detail=1.-smoothstep(.31,1.08,max(pixel.x,pixel.y));
      float jamb=1.-smoothstep(.006,.036,border.x);
      float coping=smoothstep(.968,.998,uv.y);
      float openingMask=pane.x*pane.y*(1.-max(jamb,coping));

      // Adjacent suites share blinds and artificial light. Long horizontal
      // fixtures on office floors are brighter towards sunset or in rain.
      vec2 key=vec2(lot*83.1,dot(N.xz,vec2(11.6,48.2)));
      float span=masonry?2.:4.;
      float suiteDetail=1.-smoothstep(.31,1.08,max(pixel.x/span,pixel.y));
      float suite=noise21(floor(cell/vec2(span,1.))+key);
      float tintShift=noise21(cell+key+.77);
      float shade=.5+.62*(suite-.5)*suiteDetail+.38*(tintShift-.5)*detail;
      float nightfall=.73*climate.x+.34*climate.y;
      float lit=smoothstep(.817,.966,.81*suite+.19*mix(.5,tintShift,detail)+nightfall*.22);
      lit=mix(.035+.16*nightfall,lit,suiteDetail);
      vec3 lamp=mix(vec3(1.,.648,.335),vec3(.797,.857,.891),
        (masonry?.16:.71)*smoothstep(.22,.91,mix(.5,tintShift,detail)));

      float skyAccess=smoothstep(3.,96.+lot*32.,w.y);
      float direct=shadowFactor*climate.w;
      float fres=pow(max(0.,1.-abs(dot(N,V))),3.);
      vec3 reflection=environment(R,w,clamp(2.4+dist*.002,2.7,5.));
      vec3 glass=reflection*(.31+.24*shade+.29*fres)*(masonry?.69:1.);
      glass+=masonry?vec3(.031,.055,.069):base*(.09+.18*shade);
      glass*=mix(vec3(.73,.82,.87),vec3(1.),skyAccess);
      glass+=warmth*direct*(pow(spec,117.)*(.44+.62*shade)+.048*NoL);
      glass+=lamp*lit*(.31+.63*nightfall);

      // Recessed sashes below the lintel and grouped limestone ribs.
      // The broad service bands still read when a bay is subpixel.
      vec3 frame=base*diffuse;
      if(!masonry&&!stripe)frame=mix(frame,glass*.44,.43);
      float reveal=smoothstep(.56,.88,fract(grid.y))*detail;
      glass*=1.-(masonry?.36:.14)*reveal;
      float rib=abs(fract(grid.x*.25)-.5);
      float ribAA=.125*pixel.x;
      float flute=1.-smoothstep(.051-ribAA,.051+ribAA,rib);
      flute*=1.-smoothstep(.7,1.9,pixel.x);
      if(style==2.||style==5.){
        frame*=.97+.19*flute;
        openingMask*=1.-.56*flute;
      }
      float belt=abs(fract(grid.y/(12.+floor(lot*9.))+.18)-.5);
      float beltAA=.014+.023*min(2.,pixel.y);
      float plant=brickwork?0.:1.-smoothstep(.029-beltAA,.029+beltAA,belt);
      plant=mix(plant,brickwork?0.:.058,smoothstep(1.,4.,pixel.y));
      frame*=.91+grain*.23+.12*shade;
      frame+=diffuse*(.085*jamb+.147*coping);
      c=mix(frame,glass,openingMask);
      c=mix(c,frame*.39+vec3(.037,.045,.054),plant*.77);
      c*=.64+.36*skyAccess;
      c+=warmth*direct*NoL*skyAccess*(masonry?.088:.058);
    }
`
