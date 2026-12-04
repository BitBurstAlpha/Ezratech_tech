import { join } from "node:path";
import { Font, Document, Page, Text, View, Svg, G, Path, Circle, Rect, Polygon, Defs, LinearGradient, Stop } from "@react-pdf/renderer";
import { certificateDate, type Certificate } from "@/lib/certificates/types";

Font.register({
  family: "Certificate Name",
  src: join(process.cwd(), "lib/certificates/fonts/DejaVuSerif-BoldItalic.ttf"),
});

const navy = "#102d50";
const gold = "#bc8d35";
const width = 841.89;
const height = 595.28;

function Corner() {
  return <G>
    <Path d="M0 0 H270 C196 48 60 58 0 196Z" fill="url(#gold)" />
    <Path d="M0 0 H251 C166 54 58 58 0 174Z" fill="url(#navy)" />
    <Path d="M0 0 H155 C96 35 38 75 0 135Z" fill="#082a50" />
    <Path d="M0 133 C43 66 102 36 155 0 H171 C115 30 51 57 0 133Z" fill="url(#gold)" />
  </G>;
}

function Seal() {
  const points = Array.from({ length: 64 }, (_, i) => {
    const angle = Math.PI * i / 32;
    const radius = i % 2 ? 49 : 53;
    return [radius * Math.cos(angle), radius * Math.sin(angle)].join(",");
  }).join(" ");
  return <G transform="translate(738 99)">
    <Path d="M-24 33 L-39 94 L-21 84 L-12 99 L1 43 M4 42 L18 97 L28 82 L43 89 L25 32" fill="url(#navy)" stroke={gold} strokeWidth={1.2} />
    <Polygon points={points} fill="url(#gold)" />
    <Circle r={44} fill="url(#gold)" stroke="#8e6425" strokeWidth={1.4} />
    <Circle r={39} fill="none" stroke="#fff2bc" strokeWidth={1} />
    {[-1,1].map(side => <G key={side} transform={`scale(${side} 1)`}>
      <Path d="M0 31 Q-35 21 -27 -16" fill="none" stroke={navy} strokeWidth={1} />
      {Array.from({length: 7}, (_, i) => <Path key={i}
        transform={`rotate(${i * 12} 0 0)`} d="M-10 28 Q-19 26 -21 20 Q-13 21 -10 28Z" fill={navy} />)}
    </G>)}
    <Rect x={-14} y={-15} width={28} height={28} rx={6} fill="#076eb6" />
    <Path d="M-8 -8H8L-5 0H7L-8 8H8" stroke="white" strokeWidth={2.5} fill="none" />
  </G>;
}

function Frame() {
  return <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position:"absolute", top:0, left:0}}>
    <Defs>
      <LinearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor="#b98022"/><Stop offset="38%" stopColor="#ffdf82"/><Stop offset="65%" stopColor="#c7983c"/><Stop offset="100%" stopColor="#e9c466"/></LinearGradient>
      <LinearGradient id="navy" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor="#0079bc"/><Stop offset="58%" stopColor="#06477d"/><Stop offset="100%" stopColor="#062549"/></LinearGradient>
    </Defs>
    <Rect x={12} y={12} width={width-24} height={height-24} fill="none" stroke={gold} strokeWidth={1.5}/>
    <Rect x={17} y={17} width={width-34} height={height-34} fill="none" stroke="#d8bd83" strokeWidth={0.65}/>
    <Corner/><G transform={`translate(${width} ${height}) rotate(180)`}><Corner/></G><Seal/>
  </Svg>;
}

function Detail({label,value}: {label:string;value:string}) {
  return <View style={{flexGrow:1,flexBasis:0,paddingHorizontal:6,alignItems:"center"}}>
    <Text style={{fontFamily:"Helvetica",fontSize:8,color:"#526273",marginBottom:5}}>{label}</Text>
    <Text style={{fontFamily:"Times-Bold",fontSize:11}}>{value}</Text>
  </View>;
}

export function CertificateDocument({record}: {record:Certificate}) {
  const nameSize = Math.min(43, 720 / Math.max(1,record.name.length) * 1.65);
  return <Document title={record.title + " — Certificate of Completion"} author="EzraTech Learning">
    <Page size="A4" orientation="landscape" wrap={false} style={{height,minHeight:height,backgroundColor:"#fffcf6",color:navy,fontFamily:"Times-Roman",textAlign:"center"}}>
      <Frame/>
      <View style={{marginTop:43,flexDirection:"row",justifyContent:"center",alignItems:"center",gap:9}}>
        <Svg width={34} height={34} viewBox="0 0 24 24"><Rect width={24} height={24} rx={5} fill="#087cca"/><Path d="M5 5h14L9 12h9L5 19h14" stroke="white" strokeWidth={2.5} fill="none"/></Svg>
        <Text style={{fontFamily:"Helvetica-Bold",fontSize:27}}>Ezra<Text style={{color:"#0676ba"}}>Tech</Text></Text>
      </View>
      <Text style={{marginTop:35,fontSize:40,fontFamily:"Times-Bold"}}>Certificate of Completion</Text>
      <View style={{marginTop:9,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:12}}>
        <View style={{width:130,height:0.8,backgroundColor:gold}}/><Text style={{fontSize:14}}>This is to certify that</Text><View style={{width:130,height:0.8,backgroundColor:gold}}/>
      </View>
      <View style={{height:75,marginHorizontal:70,justifyContent:"center"}}>
        <Text style={{fontFamily:"Certificate Name",fontSize:Math.max(6,nameSize)}}>{record.name.replace(/\s+/g," ")}</Text>
      </View>
      <Text style={{fontSize:16}}>has successfully completed the course</Text>
      <Text style={{marginTop:10,marginHorizontal:66,fontSize:26,fontFamily:"Times-Bold"}}>{record.title}</Text>
      <Text style={{marginTop:10,marginHorizontal:132,fontSize:14,lineHeight:1.35,color:"#364453"}}>{record.description}</Text>
      <View style={{position:"absolute",top:377,left:75,right:75,borderTopWidth:0.8,borderBottomWidth:0.8,borderColor:gold,paddingVertical:11}}>
        <View style={{flexDirection:"row"}}>
          <Detail label="DATE OF COMPLETION" value={certificateDate(record.completedAt)}/>
          <Detail label="DATE OF ISSUE" value={certificateDate(record.issuedAt)}/>
          <Detail label="COURSE DURATION" value={record.minutes + " minutes"}/>
        </View>
        <Text style={{marginTop:9,fontSize:9,fontFamily:"Helvetica"}}>Certificate reference  ·  {record.reference}</Text>
      </View>
      <View style={{position:"absolute",top:466,left:50,right:50,fontSize:9,color:"#465665"}}>
        <Text>Student ID  ·  {record.studentId}</Text><Text style={{marginTop:4}}>Course ID  ·  {record.courseId}</Text>
      </View>
      <View style={{position:"absolute",bottom:39,alignSelf:"center",alignItems:"center"}}>
        <Text style={{backgroundColor:"#e8eff4",borderRadius:12,paddingHorizontal:24,paddingVertical:3,fontFamily:"Times-Bold",fontSize:16}}>EzraTech Learning</Text>
        <Text style={{marginTop:7,fontSize:11}}>EzraTech Prototype Certificate of Completion</Text>
      </View>
    </Page>
  </Document>;
}
