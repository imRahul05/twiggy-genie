export const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
export const FS=`precision highp float;
uniform vec2 uR;uniform float uT,uL,uS;uniform vec3 c1,c2,c3,c4;
float h(vec3 p){p=fract(p*0.3183099+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
void main(){
vec2 uv=(gl_FragCoord.xy*2.-uR)/min(uR.x,uR.y);
float l=length(uv);vec2 d=uv/max(l,1e-4);
float sp=.18+.22*uS;float t=uT*sp;
float wob=(fb(vec3(d*1.1,t*1.2))-.5)*(.012+.05*uL);
float R=.72+wob+.03*uL;
float inside=smoothstep(R+.006,R-.006,l);
vec2 q=uv/R;float z=sqrt(max(0.,1.-dot(q,q)));vec3 nr=normalize(vec3(q,z));
vec3 p=nr*.85;
vec3 w=vec3(fb(p+vec3(0.,0.,t)),fb(p+vec3(5.2,1.3,t*1.1)),fb(p+vec3(2.,7.,t*.9)));
float f=fb(p*1.2+w*1.8+vec3(t*.25,0.,0.));
vec3 col=mix(c1,c2,smoothstep(.25,.75,f));
col=mix(col,c3,smoothstep(.45,.8,w.y)*.35);
col=mix(col,c4,smoothstep(.55,.85,w.x)*.3);
float cl=fb(p*1.6+w*1.4+vec3(0.,t*.3,0.));
col=mix(col,vec3(1.,.97,.92),smoothstep(.5,.78,cl)*.45);
col*=.42+.7*smoothstep(-.7,1.,dot(nr,normalize(vec3(-.35,.5,.8))));
col+=mix(c2,vec3(1.),.5)*pow(nr.z,5.)*.18;
float fr=pow(1.-nr.z,2.2);
col=mix(col,mix(c4,vec3(1.),.45),fr*.8);
col*=1.-.18*smoothstep(.0,.12,1.-nr.z)*smoothstep(.45,.2,1.-nr.z);
vec3 L=normalize(vec3(-.5,.6,.65));
float spc=pow(max(dot(reflect(-L,nr),vec3(0.,0.,1.)),0.),18.);
col+=spc*.35;
col+=pow(smoothstep(.55,.92,fb(p*2.6+w*2.+vec3(t*.4))),2.)*.35*mix(c2,vec3(1.),.6);
col=mix(vec3(dot(col,vec3(.299,.587,.114))),col,1.35);col=clamp(col*1.08,0.,1.);
float g=exp(-max(l-R,0.)*5.)*(.3+.5*uL);
vec3 gc=mix(c1,c2,.5);
vec3 o=col*inside+gc*g*(1.-inside);
float al=clamp(inside+g*(1.-inside),0.,1.);
gl_FragColor=vec4(o,al);}`;
