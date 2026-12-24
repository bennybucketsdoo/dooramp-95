import type { Look } from './art/appearance.ts'
import type { Specialty } from './game/specialties.ts'
import { overall } from './preset.ts'
import type { Bio } from './preset.ts'

interface Extra {
  bio:Bio
  specialty:Specialty
  look:Omit<Look,'skin'|'hair'>
}

// Franchise-only players. Bio includes the skin and hair colors used by
// the portrait and jersey model. Quick Game keeps its original rosters.
const profiles:Extra[]=[
  {
    bio:['Daniel Spens',14,8,7,8,8,8,7,3,'scissor','#efb69b','#cc9b69'],
    specialty:'spens',look:{cut:'parted',smile:'slight',wristband:'#cd3548'},
  },
  {
    bio:['Mike Spens',32,4,4,4,5,6,4,1,'arch','#daa07e','#302322'],
    specialty:'spens',look:{cut:'brush',smile:'easy'},
  },
  {
    bio:['Patrick Spens',18,7,7,7,7,6,6,2,'snap','#e59c76','#75432e'],
    specialty:'spens',look:{cut:'receding',highHairline:true,smile:'wide'},
  },
  {
    bio:['Clark Spens',23,7,8,6,8,7,8,3,'glide','#edaf88','#914727'],
    specialty:'spens',look:{cut:'tousled',headband:'#28d7c0',wristband:'#28d7c0'},
  },
  {
    bio:['Jordan Nelson',5,9,9,9,8,9,10,3,'glide','#e7b392','#382b27'],
    specialty:'playmaker',look:{cut:'slick',highHairline:true,beard:'stubble',brows:'angled',wristband:'#faf4dd'},
  },
  {
    bio:['Matt Shannon',33,9,8,10,7,8,8,3,'snap','#f1b99f','#975434'],
    specialty:'shooter',look:{cut:'side',highHairline:true,beard:'full',smile:'slight',wristband:'#202334'},
  },
  {
    bio:['Dan Butcher',11,7,10,7,9,7,7,3,'windmill','#e6a27c','#322322'],
    specialty:'aerial',look:{cut:'brush',highHairline:true,beard:'horseshoe',smile:'wide',wristband:'#677442'},
  },
  {
    bio:['Greg McKenzie',40,8,7,6,6,9,7,3,'scissor','#945335','#211a23'],
    specialty:'anchor',look:{cut:'curly',headband:'#ff6a2c',wristband:'#ff6a2c'},
  },
  {
    bio:['Jacob Anderegg',24,8,8,9,8,8,8,2,'arch','#da9370','#54423d'],
    specialty:'kicker',look:{cut:'slick',accent:'silver',beard:'salt',smile:'easy'},
  },
  {
    bio:['Spenny Schmidt',8,8,8,8,9,8,9,3,'scissor','#dfaa84','#39241d'],
    specialty:'spens',look:{cut:'curly',highHairline:true,beard:'stubble',smile:'wide',wristband:'#a376db'},
  },
  {
    bio:['Mason Pay',64,5,6,5,5,7,5,2,'arch','#e8b28c','#71432a'],
    specialty:'anchor',look:{cut:'feathered',build:'heavy',wristband:'#fff6e4'},
  },
  {
    bio:['Max Mitchell',12,9,10,10,8,8,9,3,'snap','#efb99e','#965e39'],
    specialty:'shooter',look:{cut:'curlyFade',wristband:'#e64128'},
  },
  {
    bio:['Daniel McCullough',27,8,7,6,7,6,7,2,'glide','#b67152','#211b23'],
    specialty:'playmaker',look:{cut:'brush',smile:'tongue',wristband:'#55aeee'},
  },
  {
    bio:['Creighton Wong',17,4,3,5,3,4,5,2,'snap','#e5a47a','#211e22'],
    specialty:'playmaker',look:{cut:'slick',smile:'grin',wristband:'#222330'},
  },
  {
    bio:['Joe Doubek',31,3,4,4,3,5,3,2,'arch','#d69672','#614434'],
    specialty:'anchor',look:{cut:'fringe',highHairline:true,smile:'easy',wristband:'#619ecc'},
  },
  {
    bio:['Wise Wolfenson Williams',88,6,6,2,5,5,2,2,'windmill','#788494','#3a4254'],
    specialty:'aerial',look:{cut:'short',wolf:true,wristband:'#45344e'},
  },
  {
    bio:['Dave Spencer',45,2,2,4,2,2,4,1,'glide','#e5ac87','#e5dfd1'],
    specialty:'shooter',look:{cut:'receding',glasses:'round',beard:'moustache',senior:true,smile:'slight',wristband:'#55784c'},
  },
  {
    bio:['Old Man Jones',99,2,1,2,2,4,1,1,'arch','#cc8763','#e5e1d7'],
    specialty:'anchor',look:{cut:'bald',beard:'full',senior:true,brows:'angled',bloodiedHands:true},
  },
  {
    bio:['Johnny Silver',7,4,4,5,4,2,4,2,'snap','#b16a4a','#d8e3f0'],
    specialty:'kicker',look:{cut:'swept',glasses:'dark',necklace:true,wristband:'#ccddf4'},
  },
  {
    bio:['Coonskin Gallahan',36,4,4,3,4,3,2,2,'scissor','#d5915c','#80472d'],
    specialty:'spens',look:{cut:'short',hat:'coonskin',beard:'full',wristband:'#986238'},
  },
  {
    bio:['Oliver Split',16,5,4,2,3,2,4,1,'glide','#dda27b','#242139'],
    specialty:'playmaker',look:{cut:'tousled',accent:'split',wristband:'#f8d77e'},
  },
  {
    bio:['Casey Watson',17,8,8,7,9,6,7,1,'glide','#ffdac2','#f3cf75'],
    specialty:'playmaker',look:{cut:'flow'},
  },
  {
    bio:['Pete Monclair',28,7,7,7,6,8,7,2,'arch','#d78d60','#482b25'],
    specialty:'anchor',look:{cut:'swept',glasses:'sport',beard:'stubble',wristband:'#65d9ff'},
  },
  {
    bio:['Sam Smith',6,6,6,7,6,6,8,3,'glide','#925035','#291e24'],
    specialty:'playmaker',look:{cut:'waves',smile:'easy',wristband:'#f6f5e8'},
  },
  {
    bio:['Tommy Lichstein',19,5,6,8,5,5,6,2,'snap','#f2ba93','#ae6f35'],
    specialty:'shooter',look:{cut:'parted',glasses:'black',smile:'slight',wristband:'#ec5849'},
  },
  {
    bio:['Chase Clover',13,8,9,8,7,7,8,2,'scissor','#edb597','#8c472c'],
    specialty:'kicker',look:{cut:'swept',headband:'#37dc66',wristband:'#37dc66'},
  },
  {
    bio:['Jett Clover',31,10,7,5,6,5,6,2,'glide','#ac6641','#191b29'],
    specialty:'spens',look:{cut:'spikes',brows:'angled',wristband:'#37dc66'},
  },
  {
    bio:['Cole Mullberry',32,6,5,9,6,4,7,2,'glide','#713e32','#532553'],
    specialty:'shooter',look:{cut:'curly',headband:'#ec68ac',wristband:'#ec68ac'},
  },
  {
    bio:['Axel Buckett',44,5,9,5,8,6,6,1,'windmill','#f2bf9b','#e9b860'],
    specialty:'aerial',look:{cut:'bowl',headband:'#448cfa'},
  },
  {
    bio:['Winston Mattews',22,7,8,9,7,8,8,3,'snap','#82412b','#211922'],
    specialty:'shooter',look:{cut:'coils',accent:'crown',beard:'shadow',necklace:true},
  },
  {
    bio:['Mikey Wilson',10,10,8,7,8,4,10,3,'scissor','#ffd0ad','#e4551c'],
    specialty:'playmaker',look:{cut:'tousled',build:'small',smile:'grin',wristband:'#15c9c0'},
  },
  {
    bio:['Uncle Jerry',50,2,2,3,3,2,3,1,'arch','#e6a77c','#b8b5ad'],
    specialty:'kicker',look:{cut:'receding',hat:'cap',beard:'moustache',senior:true,build:'heavy'},
  },
  {
    bio:['Evan Kuhnke',15,2,2,1,2,1,2,1,'glide','#edb496','#c5a16a'],
    specialty:'playmaker',look:{cut:'swept',smile:'easy',wristband:'#24232e'},
  },
]

export const extraProfiles=new Map<string,Extra>()
for(const profile of profiles){
  const name=profile.bio[0],current=extraProfiles.get(name)
  if(!current||overall(profile.bio)>overall(current.bio))extraProfiles.set(name,profile)
}
