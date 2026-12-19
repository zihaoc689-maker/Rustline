import {drawProfileLayer,drawRoofStation,drawWheelHub,pacificPixelLayer,roofStation,trackWheelAngle} from './tank-side-art.js';
// Pixel profiles traced from the supplied illustrations. Hulls and mounts keep the game aiming pivots separate.
const PROFILES={
 CV90:{
  hull:{x:-77,y:-27,colors:["#797d7f","#74787a","#6e7274","#6b6e71","#626669","#5c6063","#5a5f62","#5a5e61","#585c5f","#525557","#4c4d4f","#494d4f","#494a4c","#45494c","#43464a","#414448","#3f4347","#3e4144","#3d3f42","#3b3f42","#333435","#151616","#050605","#020202","#000000"],rows:[
   "..0kkkm.......................oooonn",
   "..mnknnmmmmmmmmmmmmmmmmmmnnmmoooonm9mmn",
   "odb99999bjklmnnonnnnnnnmoo999o9547lbolkkda955433221100232000",
   "m333322222212444444444443m4444334333344mkllllllllmmnnomnmnmmmmmmmmmnmmmnnnnooooonnmmmmlllkje7anommn...lnonnmnnon",
   "m233222222112444444444444m5444444444444mggfgggggggghgo8787776767677787568887788868588000010000kn43222040l22233ol",
   "m222222221122444444444444m4444444444444mffffffgfgggggo87667767666677666566667565775786000000000000omk20ool0322olmo",
   "m222222211212444444444444m4444444444444nfffegfgfgggggo6666666667666885766666566678767774000000000011110lmk0123ooo22m1o1",
   "nmll222111112443444444444n3344444444444nhgfgffgffffggo675765567676785566666655667885776780000000001111011988kml021251010510mm",
   "moom222111111ffe444444444o95n5444444445o9dogfgffggggfo9bf56767778887kbbk6567565667589856750000000010111104999999a9oo1101111110ojml",
   "n221211111113444444444444o5554444444445ogfggggfggfggfo8788766676788858867565677768589988667000000klo111111999999l999999oo301011100010m0",
   "ndfegeh343333l44444333221m1320000000111m019999baaa9999bbdgjkkkfkkkklljkkklllllllllloooollkkk00000ofnf00011199999o99999811221oo310111mkkm24m.0",
   ".meeedeeee5222323333333232o3323232322233o3bdddddddddddneeeddde911111110100111001110o1000111bbbbdfo90010111199999o89999911121211bjno8101110011mn0",
   "..ddedeeeeedee223333333333333322322222333ddddddddddddddedddddde21111111101111101110000101110bbbbbbncdbmm01109999n9nm99911111112mkhfefgon10000001kl1fm",
   "..medeeeddddeeeede23323333333233323323333ddddddddddddddddddddede01111111111111111111100111110bbbbbbbbbbbbbbjo99998mm99921111110mimdefeeeeejoolnj010kkon",
   "...lededdddedeeeddded9333333223333222333dddddddddddddddeddeddddee11101011101111110100001111110bbbbbbbbaaaaaabbcdoo999982221121jboefeeeeeeefedjeeoo5n43on",
   "...2deeddeeeeeeeeeeeeee83333333333323333ddddeddddddddddeddeddeeeee10101111011110100000111000015bbbbbbbbabbabbcccblghheoj121122omdoeeeeeeeefeedeegomkiaomm",
   "....mdddededeeeeeeeeeeeeg23233333233333ddddddededddddeeedddddeeeeef1111111111111111000000000000dbbbabbbbcbbbbcccbfhhhghgggbml1mfgfeeeeeeeeeegfeeeo123ll10",
   ".....4445555888899899999999aaabcbcbbcdekkkkllllllllllllllllllllllllllllllmmmmmmmmmmmmmmmmmmmmnoooonmllkjecaaaabbaaghhhhhgghgeffgfeeeefeeeefe9geefo2544m2",
   ".....867777787786766677664kk4777685n67884466554ll55655l5765555557h4665558kk578754kk877778o57767888788o98998ll9bbbmaal98785l788878778885lllmnonnoomooooom",
   ".....87767788778766656756n86o877657l7768567657o75n8576987555556674855657m64l7557o56o86785l8776588678898989oa9nbba8bel887874888888898888785g76787l99999m",
   ".....000mnnnoon5767885eggem8gggggfffgggggge22324l1333233233233222332336567m4588554l75665567665765hjhhhhhjjgh9jjjjjhhhjjjjjjhhhhghhhjhhhh7o556668oo89999m",
   "........lo9n55m487776gggggm5fggfffffgfgfgffg3335l3333222233232222232255754n8656886l665566677766766jhhhhhhjjg9jjjijhjjjjhhhhhhhhhihhhhhhj4n76666omnoi9998",
   ".........99k5lmo7878gggggek8fggfeffffffggfff5328d2333322223332232222555569a5667775k55667667866666558iiihiiha9hjjhiihijjihhhhhhhihjhhhhjj8l57666olikn7999o",
   ".........89k5m9ao86gggfgffjheffeefffffffffffee9232333233233222333227555568877665788566777777766657577hhhiihjjhhiihiifkjjhhhhhhjjjihhhhhih87576omcnhln9898",
   ".........mol3ca9588ggffffffeffeffffeeffffffffefgg83323323333233322256555567766655666666677676565566666hihjihjihhhjiim2ehhhhihiimmjihhhhhhh8775lkmanllmmmo",
   "............nnmoonfggffgfffeffgffffefffffefgffffghgf933333333333325765655657665555656767766775677677766hhhhhijjhhjijjohijhhhihjodhhhhghhhhh75oil7occa0",
   "...........okkkenckfffffgfffffefgffeffffffffgggdkgggffg93233333336765756776k8765567777777677778787777778hjhjfhhhhihijhlhihhhhhjohhhhhghhhhhb6noedneoa",
   "...........kokn9lcnfgggfggfgffgffgffffggffffggejjggffffgge733323466776667889587556577787786787878787887875hhjijiijihjimkhhhhhh5hhhhhhihhhhijocnbalamhk",
   "...........olonolk9offefffeeeeeeeeeeefffeeefffhklffffffegffge52255755555658m8555555556776875656665567555657kkjhiiihihjgoghgghmghhhhhggfghghjhcnccjhl9m",
   ".............jkmcel8hjjjimjhjjjijjhhhhhhhjijjjjhjhjjiijjijjjjihiijhijjihijhljjjjijiiiiihihhhiihhhijjjiiijjjfjjijjjiijjhjm8olljijjjighihjjjjna8kaaofokm",
   ".............kmoddanmjjjjmjjjjjjjjihjihihjjjjjjgjjihijijjjjjjihjjhjiijjhijjljjjjhjjhijijihjihhjjijijijjjjjjgjjjjjjjjjijjjjjjjjjjjjjhjjihjjjfl9acalckm",
   "............ooocoaaeokjjjmjiijjjjjihijihjjjjjjjgjijjjjjjiiiijiijjjjiijihjjjljjjjijjhhjjjjjjijijijijjjjjjjjjgjjjjjjjjjjjjjjijjjjjjjjjijjjijmccccom9mlm",
   "............0fecmaacdkollmmlllllllllllllllllllllllllllkkkkkkkkkkkkkkkkkkkkklkkkkkjjjjjjjjjjjjjjjihijihhhhghfjhgfghhhhhhghggfghhijhhejjiijicccccoljle0",
   "..............jnfoccdecncjkldmaccdccccdcnlkenacaddccccllkk9occccdcccclkknekaccccaacfemmlaoccacccccaanlkaocaaacaacaamkkaoacaccceeamfkkfloocolmmohnhm",
   "..............ohlaionnncakkncaaccm9aaacockoc9aacmcocccneknd9acanaoccbockoaacaal99bbaoakmebaccmacbbcoaknfacccoakcccobkmakcaanaoccanckjjjkfooafak9ke",
   "..............ceokmgeccnjkkocaba8ccocaancnncccaaecaccchaonaccaaccaaccfcnoeccakcdoaccnaoo9aaa9ccmaccoconedaaadciaccmdoncaaaaecdacbacmkjjkknhnfkjom",
   ".................mh9lokkkkkoabaaa9claacoakocacccmanccclfkod9cccoancaalcko9caac9ckaaanakndcaaa9cmcccnfknecccckaoaccoaknd9cacocoaaakcljjjkknholmo",
   "..................okklhnkkknc9acaaccaaacmkkcncccccaaccoakkcocccccbaaanckna9aaccaaaaahmkoc9aaaacaaacklkmckabccaaabcnakjcocaacaaabanckkjjocoedoo",
   "...................99lomeokjcoaaaaaaaanaokklaacccacaaacnkkl9cbcaaaaaaamkjeoabaaaaaaocnkkaoaaccccaalcokkakccbacaaaaankkoabaabccaaaenkkmkmjo9m",
   "......................99jmlkncnaaaaaafclkkkococcaaaacadkkkncoccaaaaaadjkkncnabaaaaicmkkkncncacaaa9bkkkkocobabcaaa9akkklemcaccccckdkjnjckn",
   ".......................mnjnknndlkcc9m9akkkkkncaocaaoaaokkkkncaoaa9odcokkkkoemkaa9mchjkkkknellca9mcakkkkkncklaaaodcnkkkkoc9oacaoadonfkino",
   ".........................ml9liocaccccojkkkkkkokcaecdolkkkkkkokccedcnlkkkkkko9cceedmjkkkkkko9adeccokkkkkkkoacecccnlkkkkkkolccdaclnjlcam",
   "..........................omkkknoonmollmlllmllloonnolllllllllloonmnlllllllllloomomllllllllllomoonllllllllllomnnoolllolllnloononnhajoo",
   ".............................mnlfi9kcfeoehkoedlliicofhdmdd9cie98dia8hhe7chi8ej7jijh8hgk7himbjem9iel9eil5fjl9jffkcmfjalik9lea9oicml",
   "...............................o..mm..mm..mm..mm..mn..mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..mm..mm...omm.omo.omm.omm",
  ]},
  turret:{x:-63,y:-55,colors:["#848789","#797d7f","#777a7c","#74787a","#717577","#6f7275","#6c7174","#6b6e72","#676e71","#626669","#53575a","#494b4e","#444649","#404448","#3f4246","#383a3d","#2e3133","#2b2e30","#1a1b1c","#0a0a0a","#040404","#020101","#000101","#000001","#000000"],rows:[
   "........................................................oooj0",
   ".......................................................1241cka70",
   ".......................................................3445aajak",
   ".......................................................3345a9cho",
   ".......................................................4446aabll",
   ".........................0.............................4447h9igk",
   "........................0i0............................oolklofhooooi",
   "........................o0ollo.....no9okkkko0...........ocbbhgha99402616l",
   "........................jhkjjo...7c112111211221k........obbbhfhbbahfcefk",
   "..................ni.....eo.....c4332322112222224.......gaaaaeabbfh12jil",
   "..................o9.....eo...oloklllklolllloloolojb....0aaaafccbao111j1m",
   "..................fa.....eo...gfdfeeffo54443bi3440il.....baaag9agco222o3e",
   "..................ga.....mk...gfcfffffo43443bi3440io.....aaaagjaajj111f1i9",
   "..................ii....kee..672112210112223241258aab....oooollolajoookkkk8",
   "..................hjokkloia000111110111110101011110001059fijookooo93433226a",
   "...........j42221222222222322111111111100001000000cjh4682234133343llkkkojb1mj",
   ".....llkjjlno93279akooookjjiea95344688886665eefffklollok36kjkk14332aaaaaaaaaaaaaj",
   "....a322233g5oblhao4557ee65566777666666666666fffffgjo41ii34i99bk01dbc9aaaaaahaaaao",
   "...l120k03264ob56bf4458fd566556kkkkkkkkkk76787fffffkl30ib746b8hj9afkj9akgaaaaiaaaai",
   "...122k35356jobihb4445djdd5566f888888888k587786ffkklllkoee4663hbhah9gk99ik9oao1",
   "..o212o202a5a2cdbc654ccbddd656688888888886888221c7666777i765673oajiabhfcok987k5",
   "..32222332o3k5654444ccdeddca66688888888888889bbbl86677749g67bf58k9oocccddco888o56",
   ".o2111k1235145444459dccdeedd78h788888888j8885abbk7767777o765jn559o9ijddddddj889koo",
   ".5223l4443677554555ccdddddded5llcccccbbfh8889gffl767i77777778756678551eddddeg889la9",
   "02232o311kjbdeeedeedddceeeedeedfffeeefeea8888888k67obl678ik577jj44o7672ddddddb889ja",
   ".oiijjjjjoijkkokjiihgfkbcccccbghhhhhhhhhhfcbbbbblfeckco54ik761dl4iggg655dddddde9999a",
   "..lj9aaaaaeeeeeeeeeeeefcbcccchhhhhghhhhhhhhcbbcdibbbbbbclkkknookdbggggl46ddddede87319a",
   ".......okkokoojifccdedfabccbhhhhhhhhhhhhhhhhbdeehobbbbbbjcccbcdooghggggh38ddddddibbdl9aa",
   "...........ooo9.......locbbggggggggggggggggghijjjhbaaaaaabccccbbbhhggggggk6eddddbbbbmaa9",
   ".........................lklkkkkkkklkkkkkkkkkkkkkklkllllkllebccchhhhhhhhhhg1ddeeooloob",
   "..............................................787351216aaaakiojcghhhhhhhhhhhieklk",
  ]},
 },
 BMPT:{
  hull:{x:-77,y:-32,colors:["#ebd5a7","#e2cda0","#e1cc9f","#e0cb9e","#e0ca9c","#dcc89a","#9c9475","#75755d","#73735b","#72725a","#72715a","#717159","#717059","#707159","#707058","#6f6f58","#6f6f57","#6e6f57","#6e6e57","#626050","#494647","#474446","#454243","#3d3b3d","#3c393b","#3a3839","#353334","#12120f","#030303","#010101","#010000","#000001","#000000"],rows:[
   ".....................................................................................ssj",
   ".................................................................................7swt66wsf",
   ".................................................................................siij6wger",
   ".................................................................................si957wa8r",
   ".................................................................................ssj76w89r",
   ".............................................................................kqqqqqqqqscar",
   "............................................................................sssttstttsssws",
   "..............................................tssssssssk..544433423444336w..s145aiigeiw......ssssssst",
   "..............................................534422111sstwwwwuutwwtssttssttssssssssssskrwssticgc8776",
   ".............................swwwwwwwwwwwwwwww541443420wqppppooonppq7667777677776689iiiefi88brqrrrqrrrsswtwwwr",
   "...............qqqqqqqqqqqqqqsssssssss1444343345jihijpppppppponqmnpp0544455455444543ggiiiifiif877jqttwwg00521w",
   "...............sjwibeig8455455555555500344433332jiifooooooooonowonopo0434434444434432cgicebcfbcifhcsifcgbiirwswwsw",
   "...............siwig99cf5433334434444004444434231biiopooooopootonnopoon4323333322333446gcfbaffdeghed7ggebabiijw451v",
   "...............siwfeccaaa4223334333340044433333220eeopoppooopsnoonopoooon7132333332333446bb9acbhiigewefdbdeefee7s53t6",
   ".....js........siwheeecbf63322333343400333323222110fpopooooopwnnonoooooooook3333232323433308bccggigc9kedbbecbeff35s06r",
   ".....wq6.......siwfifefjwwwwwwww53234003222222222215inoppoootnooooooooooooooo433322233333333jbeegegffkdeceec9ec99331w0s",
   ".....n66.......s9wib987kii9bbeib5553100131111111111140qppoowpnoooooooooooopppq343234444443322iieeegfgiwbfebbeeecei2431sks..jj",
   "....r446...r000007787dim9bcdegd8rrswwwwwwwwwwwwwwssssssssssrpnnnnnnnnnnnnooopq54244444444444218eecc9ca7ibeca9bba9gc14553qws555560",
   "rwus01ktwus24444344giie7rrrrrrrr7ac8cj555555555554333111123ic788777777777777776kkj8987777766666j77798h8fi87d999d977e7777987777777kwstsm0",
   "r60502m5444rwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwr7iaci145306wsusw",
   "..j404m5344w555454543jiiiheeiiggieiiiii4555554444444423430057e9bbbaccefeggffef7fipoopppoppq21134442w54344iabecfebbebbebw9fffbeae7rsw554343322421rsws",
   "...t04m5332w5twwwwwwwswwwwwwwwwwwwwwwwwwswwwwwwwwwwwwwwww30127aa988999cccgeefc7fe8oooooooopo0443333w4333338b898989988bbwca89b9bdfgd7246ww63134444455w",
   "....03m5333w55555555550iidhihghhiiihgefi5444445433344334400324aa988888b9bcbcba8ic9poonnoooopp542333w4222123889a88898999w99988999cb995422435s565555555s",
   "....04m5232w5mmkkkkkkkkqrrrqqqqqqqqrqqqqnmmmnnmmnmmmmmmnk003111j8898799aa899ec8ffg7noonooooppp03343w42212124a788988888bw9988778a9d9ba111233s4211212231s",
   "....03m5333w555555555355icgiifegicfggiiii235555555555553510332135j88889a99bbffaecfioooonooooppo1333w2422124326788878898w89877789ab98a511223s12211111234t",
   "....04g6323w3000000000000787777777777777ci0000000000000000022221223i98899bbadfdifeeppnonnnooopoo443w3412211221257888897w89887779889788i3113s121111111225q",
   "....0330641w540100pqn551177iffifa8dcfcacicf111112235331151031133232309ca89abbfefffmpoonnnnnooooo523w4221122222324251i9cw8887878788888887a21s211111111113w",
   "....0355s14w22416qqpppo311iccacffa8accffcafi11122111113510032232223238abcbbdcfefffopooonnnooopopo03w4222122111122333341t7888778888878877789s1111111112213w",
   "....0444i51w5wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww1022322212222adcccbaccfcppoonnnnnnooooopp5w1112221111222222323w3877777777777777787s87121112211gt",
   "....0ssss50w5344qpppppppopppoopiiiiiffgiiigfiij55543455530032332222131ibecdbbd7hfooonnnnnnnnoopopppu2213232111222223233w4417877787787777777sb98221111rs",
   "....0w....sw1sttwwwwuwtwwwwuwwwtwwtwwwwwuwwwwwwsuutttuttw1031222121223ibbdbbba7fjoononnnnnnnoooooppwpo02322223222234323w4440788877777777778sacc8112ws",
   "....sw.....s55531npooopooppppppppoiebceeeiieb9eh3445444440033243232231iba889ba7fmoonnoonnnnnoooppppwppopq33231322223432w4343088888778778788t9cc8iswk",
   "...........ssssswwsoonnooopoooppppqfec9bdecdbcb9i433444440023323234322fa99bacb7gjooonnnnnooooooopppwpoooook233221122223w33333i8888777778888tcaawwrmkw",
   ".............rlqklkwnoooooooopopppp8ifceedbfeefgc334444441023322243430898aaecc78ioooonnooooooooppppwppoopppp33123223432w423431ba9987878889gw9qskmkklw",
   ".............slrmmkmrnooopppoppppoppifgcfacaccccij32444430052223442118ace99bcgiicnnoooooooppooopppownoppppopr2221134314w1443346cc8888888ba7swkklkrlmw",
   ".............slkklmlrwwwwwwtwwwwwwwwwwwtwtwwtwwwwwwwwwwwwwwswwwsswwwwwwwwwwwttsswwsswwwwwwwwwwwsstwwwswwwwwwwwwwwwswwwtswwwwwwwwwwwutwwwwwwqkkkklwlk",
   ".............lmlwlllllllmmmsfifiegiiiiiisklllsicgfgfiiifiejqlmmnwbigfihfgiihbsmmllsfifeffgiiiebwklllwciiefiiifiii7rkklmwfeb9efeccfe9skkkkkklkkklkmls",
   "..............wlwlklllllmmsgggfeeegfiighislkkqigfgegiiihhcfslllsifffifhfcgfii7qllkafeciefggfhfgisllkwfiighiiiihffcwllksbec988adadb9eiklkkllkkllmtlm",
   "..............wkktkllllmllwcffeediefhiiicsllwiiecgfiihegffg7kllwgifiegiffhgggfsllsiffecceighfggirmlwifeihfiigiihfh7nmmr9b9aaa989befe9tlkkkkllkltmms",
   "...............skktlllllmk7eeebcw8jjfggfermmsgifegfw7sfeefiiwlk7iifggw7p9hificwlktbfbea7q7segfifiqlsiigfiiw7sihefecwlo7fd9b9s7r789cfewlklllllkwkls",
   "................skktlllmlqggfee7mbitbigfe7klwgfeegv9ig8eefhislriigii7jibsbfhghnllsecdc9sgijcdefggwmtifgfeteij7fffgisltieab9878it79bbcslkllllkwlks",
   ".................slksllllqiedbcewiesggeff7kmwfeederi9qfefffislriigffgwadwieeigqlktgebcewiewfbacfhwmuieieeji97iegeeismsiba99bwb8w99aa9tkllllkwkks",
   "..................skkskllk7ececeawwebbefgsmlsgebee8rt7cffegiwlk7iigfebtw9cgggcwmltefebdbwtcbbbcbeqlsieeid9qt7cffeefwlo7ea999iwtc88b99skllllwlkt",
   "...................sklskllwedeccebcaabeffsllweccc9d8bffefff7klmwiffecf9afeefiisklseccgeb99cbdfgfrlksihecfcaaccfbeg7kllsebb99b9889a9a9tkklqtkkw",
   "....................skktllsgec9ddabbbcffisllkqbebdd9dbccifetmmmtghigceceeeiff7qlkkifeceebcb9eeeiskklwcgb9ccaabdedcslklsebcbb9a8baabbkkkkrrljw",
   ".....................slktlltgebbc9ccceedsllllwefeebb9cegffkpmmmlwiiebgefffcfitkklls9eebcccbcbccwklllwiegbacbb9dffiqlllkwfb99ba9999bcslkwqlkr",
   "......................skksmqrbbfcegeacewklllmlthdbcdeeebi7wmmmmmqrgffeeeeffbsllllllsieeeegeeeekrlllmmtgdddbbbbbi7tkllllrqb9bb9ab9eeskmwklpr",
   ".......................sllmuktfbbieafisklllllmmt7fgefbe8swmmmllmmnwebbigce7tlllkkklmw7bfggfe8wrmlllllltegcbb9birwmklllllqwibacefc7tnwtlmwj",
   "........................sollmsuwsrrrswsssssssssswtsrrrwtssssssssssswwrrsswusssssssssswusssrtwttsstststwstwssswuswsutttutwwttssswwwspmkks",
   "..........................tkllllkkkkkklkkklkkklkkkkkkkklkkkkllkkkkkkklkkkkklllllllllllkkkkkklkkkkllllkkkkkkklllkkkkkkkllllklkkkklmlkkvr",
   "............................swrkklklmlmmmmmmmnnmmmmnnnnmnnnnnnnoonnnppoppnppooppppppqqqqqpqqqqqpppqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqrws7",
  ]},
  turret:{x:-70,y:-60,colors:["#efd9ab","#e2cda0","#e1cc9f","#e0cc9f","#e1cb9e","#e0cb9e","#e0ca9c","#dec99d","#d7c295","#999074","#7a7862","#73715b","#717159","#707058","#706f57","#6f6f57","#6e6e57","#6e6d56","#6c6c55","#6a6a54","#616051","#42403c","#3b393a","#3b383b","#393736","#2e2c29","#191817","#090807","#050404","#010101","#020000","#000001","#000000"],rows:[
   ".....................................w",
   ".....................................a",
   ".....................................a",
   "................................st...a",
   "................................aa9..a",
   "................................qr...a",
   "...............................0ss9.kpq",
   "................................88tsutwssrssr",
   "................................88adq730fdhfr",
   "................................88iio641liggr",
   ".............................atwwwkff226lehdr",
   ".............................khcejjhf0244hfdr",
   ".............................ktsaabhjw225wgcr",
   "................................pjkjfa1240fjtl8",
   "................................kjiedj86219787t",
   "...............................achhihea266r1677r.qat.....aat",
   "..........................wwwwtjhiiihew4458857689wwwwwwwwwwwr",
   "..........................lwpjwfidbaab90000w0000rkkkkkkkkkkjwwwwwwwwwwwwwwwwwwwwwwww",
   "............................abwih0199hkkjjjedfcbbbcefhhehiiiihijjiiihffjjb888888888w",
   ".............................twjc058ppppppppppp999a99aaaaaa9lolloooooooppstwwwwuwwww",
   "..............................rwk033lmmmmmnmmnm01555443422120cgedddecdccwei85536675w",
   "................................t067ommnnnnnmmnm7121212111121jdfddccbcccafgk5533665w",
   ".................................r778onmnnnmnmnnn7223111112122keccbbdcewfffg4355656w",
   ".................................k0788lnnnnnmnmmnmmll31111122443abbcfdgafgghh465262w",
   "..................................aatmpqqqqqqsnnmnmmmop211242535427idbwjgbfbaotwsstw",
   ".....................................kwlmnnmmnmmmnnmnnon764454224671fjbhtrwa",
   ".......................................wtmlmnluwwwwwwwwwwwwwwwwwwwwvtstw",
   ".........................................tonmopppqqqrrrsuwwwwwtssww",
   "...........................................mwqjjjjjhdcfjr6611bjwdw",
   "..............................................wtcighfhhgr35669bwgw",
   ".................................................twbhghhr51447jwbw",
   "...................................................ktjhir56241hwgw",
   "....................................................ghecs66226bwiw",
   "...................................................wwwwwwwwwwwwwwrw",
   "...................................................85666666666468dw",
   "",
   "",
   "",
   "",
   "",
   "",
   "",
   "w",
  ]},
 },
 Bradley:{
  hull:{x:-75,y:-32,colors:["#d6bd8d","#ceb584","#cdb584","#ceb485","#ceb484","#ceb483","#cdb484","#cdb483","#ceb384","#cdb384","#cdb383","#cdb283","#cdb382","#ccb383","#cbb282","#cbb080","#c8af7e","#c7ac7b","#aa9467","#57544e","#3b3b3a","#2a2826","#050403","#010002","#000000"],rows:[
   ".........................................................................................................ioo",
   ".....................000o..............00o...............................................0000000000jdefggj34",
   ".....................0fdojiiiiiiiiiiiih3eo...............................................gfgggfgggfihhfghjbf3ffee0j.......nnm",
   ".............mhhm....03follllllllllllllg6o...............................................egggggggffiff13gj3393e33113f0o...i3o",
   ".............n1dcfd6gi3fod336998ed89d40g3o336dgloommmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmmomhggggggggfj31261jhd0llllllll2n...e6m",
   "............j19669dfe2oooe133333331444c13fd3d31366a1347a944ddbba9643412636a4dcad3363162eoommoooooooo43141136eoooooooooom..g3n",
   "............fdd9dedefedfgd9dddddeeedd69eed3ddddbd9dddeffdefeefeeeeeededdefeefeeefddd69e26ghggggggggfg836dddd3dfd2de293111.g4n",
   "....0gfd6deffefeefeefegfefcfffffeceggggffeeeeeeegeeeeeffeeefefeegfefeeffffefffeeffffgeeeffffffgffeeeeceeeef79ljjjjjjjjle1ci0hm",
   "....5a76789adee94eebadaaada4b9c487bddedddbd39bb46ae4e884dadaeaaaae8a476aadbfa7eea8daeea78ec9ce9b77dab3694abc1ljjjjjjjjjjk185om",
   "...mabdb6a9dbabda6ad6864ca7ab9424a8d6ccbda9aa5c8898464eddaaaaadaa4da716a7bdeacbeeecdccdcd75dda4d9ab9886498975ljjjjjjjjjjjm626h........lmmmmmm0",
   "...h7d769ad86a76cb844318854aa644661d97dbaad4a66aad8a697ad97d6a4d6a95987667d7cb8b6bdbac9c99ac84aaaad841596a671ljjjjjjjjjjjk0le79.......om1750im",
   "...e7d86626bd49d8472468627a95a16329bd84666dda64c69ad76ed8cc466d8ec973514a9ddd92a6b6daa77bca574d8fd7cd16461418ljjjjjjjjjjjkf50k62b.....oo1160lm",
   "..oe6178ab84347aa9611a4312b4a977d6638c7d4474645364a56d8677c6a987b66913849879466aa4de5b54778874bdb6a4a44a8a776ljjjjjjjjjjjkccc70k33e...oo11105m",
   ".om33144636359858259644694444cd66a6a9da77444124674587c66343aaad849a654987a9ad7447eed94aca89d84c77caaa6a4a28c1ljjjjjjjjjjjk7588a50j73.lom1340im",
   ".gh441632448446461d746d66d6aa7aacc75bd89797737411ca46466765ada6c7dd68dd12e7d4a4ce8bc8a56c6d6a9a79858774ae5d55ljjjjjjjjjjjk555a97ac0j6c6kie40km",
   ".0d75732644316946d86594864a7a41aaa9dac76a6aaa71421a8411774a186646778a46d47d66986a85d8d96d8d64485944cca44525c5ljjjjjjjjjjjk784727e56e0je41jk00n",
   ".ocdd416613963d24c6dd641885a7aa4614e48784ad881a4474848aa8ad6abd75c48254d8de648544448d24cd4881944688646a11c955ljjjjjjjjjjjk516116d967dc0i6330om",
   ".kd7166131354444d949656664a466a1d3686775a1dc4442a964c8a6a45aa7eca78447156aa72646a2391421438adaa4a24147daae7ccljjjjjjjjjjjk1384543841a4a80i2dd4m",
   "m1bc76763a4136a1a6c6a6d644dd94d7838841a1a83ac87886aab7b75a14aa6c7dd8975b8d9a2aa6461a4aa986caa177d183c8ccd75ccljjjjjjjjjjjk563417968266a14cf333d0m",
   "0i648654396366a67646da72a86654a54e421517314488c978a7c67aadc858c574a5aa7ac8a6264881347a67aa6da64441a7771cacaccljjjjjjjjjjjk411446423628426895i316el",
   "lj1167925916a67b666edd7d221a11a71a1512c2231c577addddd57ca4d17ace8cc6ccd715cdd1747bd56548a1c1675dccc7dc55a5cccljjjjjjjjjjjk231494188418a18d7155i0d33m",
   ".o218bba1188986abd7cbd8444c588e77271d5577444c79ccc1895c5c856eecefcedc5228cc87adcd55b95a7cd917a55ccccb8ceaccccljjjjjjjjjjjk431812124418425318781fj063m",
   ".m26looooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooooomfj",
   ".l61lefccc442daa44da5a545bdcabeeceed46dc95d67d8a1584b87c81c8ddbcd5c58cea5aaedadc734aa169e4154884497acd22176ccd28dbcec5ce719d7cc4d5da162861122464a1o3ii",
   ".0adla62a62a381178294c5269417a8669da784278953a8d5668797cc7d1927852a4c7438a48db6dd814d24a22652461422a28211462a1627277ea813738218822161346133123311eo011m",
   "..13ld844198319462361642aa4em383m6e8266a62ca9a9c786a7ddd5ca77b7a7a5d46lo66oj69dc5aceacc688a634728821261616d49dead1m9fko866961498141441416461433140313000",
   "..g3ld583491369784888841689ci06edecd2757ce65a2ccd74ea9777c1ad4484797dclogflied6ad74da7d4ac7662223223917a74e267b773i36ood63194831144341126a9336413k13131o",
   "..01la681738664ac64814454968ljg006c14464a6a698347dd486a7658a448a64da9dil33ih66a6dd6acc4747d494391434341455646a4da40hfom8611149431311311114133611jc24130m",
   "..mkma889199698444958451412c00c1o5117186218354651a6dd1d15d86889849c7acflecofc63d47dd44a3249a386286414319144771669cohch38a216ae8131613111116224a3kli10imo",
   ".....21441468614842621143694acfa9684464a74543611ad6aa44147548422ad5ad8ca8e78d6c9684d76d7676481414161415866aa1a4c62c7489a4168a611331331111114111okkiik00i",
   ".....0145a71591514d71aa5681dc77dd7da827a41611413186a678adda9465278a64d7dd7661a267a874287a683368116696861913441128dd821a761616113111113111111113kkkmm.0.0",
   ".....m115e8148a42d8bcc8579a7d7c27aa7661d77d5271727cecab4695ca57cc9b8ac7d7a4771d5dcccdccc8a699834c874975844a57677844115111544144111111111514111nmkkm..1mj",
   ".....occde8cdccc67fd8cccd78dcaac577bad4fccc7c7ca5a7ded796ceda55cc755eecddda6a8aeefc7ceedda389adcbb5dc57718bc741ab145a651851635764111133141181hiokkk..kn",
   "......oooooooooooooomnommmommoonooooooomnmmmommnmooooooooooommmmmoommoooooooooommommmooonooooooooommommooooooooooooonooommooooooooooooooooooomimkkk",
   "......oklhhiiiiiiijolk0hohhhh0oe0lkkkkkk0fmfhhh0oh0lkkkkklo33mhhhhjefokkkkkkkm91lhhhhnf6mkkkkkkkn50mhhhhmcemkkkkkkkoh0jgffhohemkkkkiiiiiiiiiiohokkk",
   "......mkoimiiiiiiihhmhfmhhhhhhhk10kkkkkhdmhhhhhhhi30kkkkkl10hhhhgghhm1nkkkkkmemghhhhhhhi3okkkkko3lfhhhgggflfmkkkkkm3ogffffffehfokkniliiiiiiiiiikkkm",
   ".......kkmhhiiiiioikm3ohhhhhhhhhm6okkkneohhhhhhhhhjfokkkk0ehhhghhghhhn7mkkkk7jhghghhhhhg0fkkkkkhihhgghhghgf0ekkkkkfmgffffffff50gkkkihiiiiiiimh8kkk",
   ".......kkliimiijlhglgihhhhhhhhhhhjdkkkghhhhhhhhhhhho7kkkm8oghhgggghhhhglkkkogcghhghhhhhhj1mkkkmc0ghhgfghfggh2nkkkm3cggggfffgffj1nkknijhiiiimhhjkkm",
   ".......kkkoohhhhhooldmhhhhkiihhhhjemklfohhhhkiifhhhhbokkofgghhmijnhhhhm6lkk1ihhhhmiiohhhg0hkkkh0ggggniimhghg00kkk1kggffmjimffea0ikkkoiijomihhjkkk",
   "........okkkohnclkloe0hhhliiijhhhh3mkoehhhgmiiiighhh6okkhhhggfiiiimhhhmdkkkgohhhliiii0hhgogkkkhogghiiiiicghgodkkkdoghgoiiiicffemekkkkmiiiihokkkki",
   ".........mkkknkklkloehhhhjiiijhhhheokodhhhhiiiiihhhhdmkk1jhhhiiiiioghhj9lkkfohggmiiiilghhoekkkeohhhoiiiiogggndkkkeoghgniiiijffeoglkkkkkklmkkkkk0",
   "..........mkkkmkkkkof0hhhoiiikhhhhbmko3chhhoiiijghhg6okki1hhghiiiiohghmdkkkfoghgiiiii1hggogkkkgmghhejiij0gggoekkkfngfgmiiiihffblekkkkkkklkkkkn",
   "...........jkkkklllkeohhhhoilhhhhk3mklfoghhhoilhhhgifokkofhghhiiimfghhmekkkh0gggfoiimgghg0hkkki0ggghmiiogggg00kkk0igffcmiikefff1jkkkkkmkkkkj",
   ".............mkkkmkl00hhhhhhhhhhhjekkk00hhhghhhhhghm3klkmgmgggghghggghfmkkkmf0fghghghgggiamkkknejggghhhggggffmkkknb0fffffffffek3okkklkkkkkm",
   "..............okkkkloemhhhhhhhggo6nkkkmemhhhhghhhhkcokkkki90gghggggfgmdlkkkkf0gggggggggg0fkkkkk50ffgggggggf0fkkkkkfheefefffeff1elkkmkkkkm",
   "................kkkkmldoghhhhhhld0kkkkkldogghhgggj30kkkkkk361ggggffgoemkkkkkocjhfggfffgheokkkkkoeehffggffcj1mkkkkkmelfedeefef03nkokkkkki",
   ".................mkkkoj6jihghcm20kkkkkkkjfjihgf0oh0kkkkkklmgen0fghl11nkkkkkkkm3cohgcgmhemkkkkkkkm3hofgbgo11mkkkkkkkmdcmgec0m06nmkkkkkn",
   "..................jkkkkmheg1hcfmonmnooooomfgffh7foooooooononjgghhc30nooooooonom0g6hhf3inoooooooooo0gfhh3ehonoooooooom0aegff8kokkkkkn",
   "....................mkkkklomokkkkkkkkkkkkkklomolkkkkkkkkkkkkkkmmmmkkkkkkkkkkkkkkknmmmkkkkkkkkkkkkkkknmmmkkkkkkkkkkkkkkkmmmlkkkkkkl",
   "......................mkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkm",
  ]},
  turret:{x:-41,y:-59,colors:["#dbc395","#d2b989","#cfb687","#ceb586","#ceb583","#cdb585","#ceb484","#cdb484","#ccb484","#ceb384","#cdb383","#cdb283","#ccb383","#cbb281","#c9af7f","#c1a879","#b49d73","#b09d77","#b29b71","#af9668","#ac9365","#7b6d51","#332f27","#060504","#000000"],rows:[
   ".nnnnnnnnn",
   "oc8cfldcd3o.lllh",
   "mcd1mmmeo08.4571",
   "mc3ommmno00i236a",
   "mmnhmmm0o00j833a......o1n..............0h0",
   "me1emolel40i8337......0g.............o1dda310",
   "mcccdc86cc0ia373.......0.............neabdb78",
   "m5acdbca53f.a633.......0............mmmmmmmmmmn",
   "n111111000o.3666.......0.........efn101a1411110..nooooo",
   "mm........e.4649.......0........8deoe2hlmmm0o11ioeeeeeem",
   "mm........e.e7c7.......0........meem7ehkmmm0o22m1eeeeedo",
   "lnnnnnnnnnknm5d1.......0........oeed83hlmmm0o11o2edeeeeo",
   "mmmmmmmmmmmmne5........klmmmmmmmo0e1caflmmm0o11o1fdeeeeo",
   "ncc877b7656eonnnoooo0.od7375578773eoolfkmmm0o21n2eeeeeeo",
   "oa776ac77772e7226a22lnc557353449552ne44429fmn12o41ecdeeh",
   "oca44a766767e66632aen7c6377adac8735n7ad754adcdefoneiiil",
   "o76a6966463b1moonmmllllmmmlllmikkkkkkkklllllllll18ddmonnoonm",
   "omlmlmlmllml2f660igggggggiggiia7777caddad69ca7640e332d021221nmmo",
   "..l3aaaaa63dn3c60gggggggggggii9a779acddacaa7668aan33664111111nd2",
   "..0a3355333na8590gggggiiigiigi267bc7caa7acc69c7ac30a4830211121neg3312nl",
   "...oa76339c163990gggggiiigigig24766caaccacc7a7aac4l5387am111112of22231o",
   "....243644n6c9640ggggggiiiiiii2958cc78cc7a957534756o33676o111121n43223o",
   "....o3223id763730gggggggggggii38aaaacdcccaa675647779d33336n11222an2211o",
   ".....43abi6977360gggggggigggii77ab9bbcbaaba3363363a7o67667ao132222no",
   ".....lnon59565750iggggiggggiii23aa76d69aaca736a6a9c7a2aa885eooooof5n",
   "........o7995c330iggggggigiiii697a786bbaac937a9dc9c6bl446322feffeen",
   "........n7caa3770iigggigiiiiii2479aaaab6664a4699cb644dma30eeeeeefo",
   "........nebd4ad50iiggiiiiiiiiioooooooooooooooooooooooon20fffeeffn",
   ".........mgfgfgjfgggiiiiiiggijkkkkkkkkkkkkkkkkkkkkkkjlo",
   "...........mkkkkkoooooonnnnonnkkjkkjjjkkkkkkkkkkkkkkkko",
   "............mkkkknkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkoko",
  ]},
 },
};

PROFILES.ZBL={
 hull:pacificPixelLayer(-82,-34,164,44,[
  [0,[[-80,-26],[-66,-29],[40,-29],[63,-24],[81,-18],[81,-14],[65,3],[59,8],[-69,8],[-75,4],[-81,-12]]],
  [7,[[-79,-25],[-66,-28],[40,-28],[62,-23],[79,-17],[79,-14],[64,3],[58,7],[-69,7],[-74,4],[-80,-12]]],
  [8,[[-79,-12],[-72,-10],[63,-10],[58,-6],[48,-3],[42,1],[-72,1],[-77,-3]]],
  [0,[[-80,-26],[-66,-29],[39,-29],[61,-24],[81,-18],[81,-14],[72,-6],[65,3],[59,7],[55,6],[53,-5],[44,-10],[-79,-10]]],
  [2,[[-79,-25],[-66,-28],[39,-28],[61,-23],[79,-17],[80,-14],[71,-6],[64,3],[59,6],[56,5],[54,-6],[44,-11],[-78,-11]],{x:2,y:-22}],
  [3,[[-79,-25],[-66,-28],[39,-28],[61,-23],[79,-17],[74,-16],[59,-21],[38,-25],[-78,-24]]],
  [1,[[50,-13],[79,-16],[80,-14],[71,-6],[65,2],[59,6],[56,5],[54,-6]]],
  [6,[[67,-8],[71,-8],[67,-3],[66,0],[62,4],[59,5],[59,2],[62,1],[64,-4],[67,-4]]],
  [0,[[63,-18],[75,-17],[80,-16],[80,-14],[74,-15],[67,-14],[62,-15]]],
  [8,[[65,-17],[74,-16],[78,-16],[77,-15],[67,-15],[64,-16]]],
 ]),
 turret:pacificPixelLayer(-79,-74,125,48,[
  [0,[[-76,-44],[-69,-47],[-58,-47],[-54,-50],[4,-50],[16,-48],[29,-41],[38,-40],[43,-37],[40,-34],[21,-30],[15,-27],[-55,-27],[-60,-29],[-75,-29]]],
  [2,[[-75,-43],[-69,-46],[-58,-46],[-53,-49],[4,-49],[16,-47],[29,-40],[37,-39],[41,-37],[39,-35],[20,-31],[14,-28],[-55,-28],[-60,-30],[-74,-30]],{x:-2,y:-54}],
  [3,[[-74,-43],[-68,-45],[-57,-45],[-53,-49],[4,-49],[16,-47],[28,-41],[16,-43],[-53,-46],[-70,-43]]],
  [1,[[-74,-33],[-61,-33],[-55,-29],[14,-29],[20,-32],[27,-33],[20,-31],[14,-28],[-55,-28],[-60,-30],[-74,-30]]],
  [0,[[7,-47],[24,-43],[36,-38],[34,-34],[21,-30],[15,-27],[5,-28],[0,-34]]],
  [2,[[8,-46],[24,-42],[35,-38],[33,-34],[21,-31],[14,-28],[6,-29],[1,-34]]],
  [3,[[8,-46],[24,-42],[35,-38],[32,-37],[24,-40],[12,-44]]],
  [4,[[1,-34],[18,-36],[33,-36],[33,-34],[21,-31],[14,-28],[6,-29]]],
  [0,[[-34,-45],[-20,-45],[-18,-43],[-18,-36],[-20,-34],[-34,-34],[-36,-36],[-36,-43]]],
  [3,[[-34,-44],[-20,-44],[-19,-43],[-19,-36],[-20,-35],[-34,-35],[-35,-36],[-35,-43]]],
  [0,[[-13,-48],[-13,-73],[-12,-73],[-11,-49]]],
  [1,[[-12,-50],[-12,-58],[-11,-58],[-11,-50]]],
  [0,[[-59,-48],[-59,-55],[-44,-55],[-40,-53],[-40,-48]]],
  [2,[[-58,-49],[-58,-54],[-45,-54],[-41,-52],[-41,-49]]],
  [12,[[-58,-50],[-58,-53],[-54,-53],[-54,-50]]],
  [0,[[-8,-49],[-8,-54],[2,-54],[2,-49]]],
  [4,[[-7,-50],[-7,-53],[1,-53],[1,-50]]],
  [12,[[-6,-51],[-6,-53],[-3,-53],[-3,-51]]],
 ]),
};

const INK='#171a19';
const BRADLEY_VISUAL_SCALE=.94;
const BMPT_CANNON_PIVOT={x:-3,y:-39};
const BMPT_CANNON_INSET=17, BMPT_CANNON_EXPOSED_LENGTH=37.5;
const bmptTurret=PROFILES.BMPT.turret;
const bmptTurretFront=bmptTurret.rows.map(row=>bmptTurret.x+row.replace(/\.*$/,'').length);
const palettes={
 CV90:{metal:'#575b5e',shadow:'#373b3c',light:'#777d7e',finish:'#505457'},
 BMPT:{metal:'#787865',shadow:'#3e3e3a',light:'#a99a76',finish:'#cbbb94'},
 Bradley:{metal:'#c1a777',shadow:'#594f39',light:'#deca9c',finish:'#716754'},
 ZBL:{metal:'#c3b88f',shadow:'#505644',light:'#ded3a8',finish:'#7b775b'},
};

const roofStations={
 CV90:roofStation(PROFILES.CV90.turret,{x:3,deck:-45,rise:9,paint:['#535b59','#8c9690','#404b49','#85968d'],length:29}),
 Bradley:roofStation(PROFILES.Bradley.turret,{x:8,deck:-50,rise:8,paint:['#a99060','#d5bc8e','#4e4b3e','#8f947d'],length:25}),
 ZBL:roofStation(PROFILES.ZBL.turret,{x:-4,deck:-49,rise:4,paint:['#a49d78','#ddd3aa','#404943','#8a9f8c'],length:25,usePhysicalMuzzle:true,style:'zbl'}),
};

const roadWheels={
 CV90:{centers:[-43,-28,-13,2,17,32,47],y:9,colors:['#484b4c','#8a8e8b','#282c2c']},
 BMPT:{centers:[-43,-24,-6,12,30,49],y:9,colors:['#73715b','#baac84','#3e3a2e']},
 Bradley:{centers:[-47,-29,-11,8,27,46],y:8,colors:['#c1a575','#e1c791','#796747']},
 ZBL:{centers:[-56,-26,13,43],y:5,colors:['#575850','#888a7c','#30342e']},
};

const armorDetails={
 CV90:{outline:'#161c1d',trackBase:18,scrape:'#9b9f9d',rim:'#696d69',char:'#313534',
  hull:{scrapes:[[41,-11],[-43,-14],[11,0]],breaches:[[27,-9],[-52,-12]],cuts:[[40,2,16,14],[45,13,13,4],[48,15,12,4],[-75,-17,8,4]],wheel:[48,7],debris:[[54,18],[-54,19]]},
  turret:{scrapes:[[-28,-36],[3,-34]],breaches:[[-35,-37],[4,-36]],cuts:[[-7,-55,8,3],[-6,-52,3,5]]}},
 BMPT:{trackBase:19,scrape:'#bdaf8d',rim:'#817557',char:'#353631',
  hull:{scrapes:[[25,-12],[-44,-8],[-56,-15]],breaches:[[21,-9],[-45,-11]],cuts:[[-53,3,18,14],[-62,12,15,4],[-58,15,15,4],[-46,-23,13,5]],wheel:[-44,7],debris:[[-51,19],[52,20]]},
  turret:{scrapes:[[-21,-42],[-5,-39]],breaches:[[-28,-38],[-5,-41]],cuts:[[-35,-60,5,8],[-13,-31,5,4]]}},
 Bradley:{outline:'#201c16',trackBase:18,scrape:'#e1ca9c',rim:'#9d8256',char:'#433d34',
  hull:{scrapes:[[45,-16],[-32,-9],[-55,-22]],breaches:[[34,-11],[-40,-14]],cuts:[[37,3,18,14],[44,12,14,4],[48,15,11,3],[-74,-22,8,4]],wheel:[46,7],debris:[[54,18],[-54,19]]},
  turret:{scrapes:[[-23,-39],[9,-35]],breaches:[[-25,-39],[11,-37]],cuts:[[-41,-59,9,5],[-40,-55,5,3]]}},
 ZBL:{outline:'#202420',trackBase:19,scrape:'#d8cda5',rim:'#969074',char:'#383b34',
  hull:{scrapes:[[39,-19],[-32,-17],[-55,-21]],breaches:[[36,-22],[-40,-15]],cuts:[[47,-9,13,13],[-73,-21,11,8]],wheel:[43,5],debris:[[48,18],[-54,19]]},
  turret:{scrapes:[[-30,-43],[9,-36]],breaches:[[-34,-40],[11,-35]],cuts:[[-57,-54,10,8],[-32,-49,7,4]]}},
};

function cutContains(cut,x,y){
 const [left,top,w,h]=cut;
 return x>=left&&x<left+w&&y>=top&&y<top+h;
}

function paintRuns(layer,cuts=[]){
 const runs=[];
 for(const [index,row] of layer.rows.entries()){
  const y=layer.y+index;
  const mask=cuts.length?[...row].map((code,x)=>cuts.some(cut=>cutContains(cut,layer.x+x,y))?'.':code):row;
  for(let start=0;start<mask.length;){
   const code=mask[start];
   let end=start+1;
   while(end<mask.length&&mask[end]===code)end++;
   if(code!=='.')runs.push([layer.x+start,y,end-start,layer.colors[parseInt(code,36)]]);
   start=end;
  }
 }
 return runs;
}

function outlineRuns(runs,color,maxY){
 const left=Math.min(...runs.map(([x])=>x))-1,top=Math.min(...runs.map(([,y])=>y))-1;
 const right=Math.max(...runs.map(([x,,w])=>x+w)),bottom=Math.max(...runs.map(([,y])=>y))+1;
 const width=right-left+1,widthEnd=width-1,height=bottom-top+1;
 const cells=new Uint8Array(width*height),queue=[0],outline=[];
 for(const [x,y,w] of runs){
  const start=(y-top)*width+x-left;
  cells.fill(1,start,start+w);
 }
 cells[0]=2;
 for(let i=0;i<queue.length;i++){
  const offset=queue[i],x=offset%width,y=Math.floor(offset/width);
  const adjacent=[x>0?offset-1:-1,x<widthEnd?offset+1:-1,y>0?offset-width:-1,y<height-1?offset+width:-1];
  let touchesArmor=false;
  for(const next of adjacent){
   if(cells[next]===1)touchesArmor=true;
   if(cells[next]===0){cells[next]=2;queue.push(next);}
  }
  if(touchesArmor&&y+top<=maxY)outline.push([x+left,y+top,1,color]);
 }
 return outline;
}

function makeLayer(layer,damage,outline,maxY=Infinity){
 const body=paintRuns(layer),wreck=paintRuns(layer,damage.cuts);
 const bounds=[layer.x,layer.y,layer.x+Math.max(...layer.rows.map(row=>row.length)),layer.y+layer.rows.length];
 return {body,wreck,bounds,outline:outline&&outlineRuns(body,outline,maxY),wreckOutline:outline&&outlineRuns(wreck,outline,maxY)};
}

const sprites=Object.fromEntries(Object.entries(PROFILES).map(([model,{hull,turret}])=>{
 const details=armorDetails[model];
 return [model,{hull:makeLayer(hull,details.hull,details.outline,details.trackBase-1),turret:makeLayer(turret,details.turret,details.outline)}];
}));
const charred=new Map();

function armorBounds(profile,offset,scale,center,bodyFacing,turretFacing){
 const {bounds:hull}=profile.hull,{bounds:turret}=profile.turret;
 const horizontal=([left,,right],sign)=>sign>0?[left,right]:[-right,-left];
 const [hullLeft,hullRight]=horizontal(hull,bodyFacing),[turretLeft,turretRight]=horizontal(turret,turretFacing);
 const left=Math.min(hullLeft,turretLeft)-offset,right=Math.max(hullRight,turretRight)+offset;
 const top=Math.min(hull[1],turret[1])-offset,bottom=hull[3];
 return {x:center.x+left*scale,y:center.y+top*scale,w:(right-left)*scale,h:(bottom-top)*scale};
}

function wreckTone(color){
 if(!charred.has(color)){
  const rgb=parseInt(color.slice(1),16);
  const luma=((rgb>>16)*.25+((rgb>>8)&255)*.55+(rgb&255)*.2)*.54;
  charred.set(color,'#'+[luma,luma*1.01,luma*.94].map(n=>Math.round(n).toString(16).padStart(2,'0')).join(''));
 }
 return charred.get(color);
}

function drawArmorLayer(c,layer,dead){
 const outline=dead?layer.wreckOutline:layer.outline;
 if(outline)drawProfileLayer(c,outline,dead,wreckTone);
 drawProfileLayer(c,dead?layer.wreck:layer.body,dead,wreckTone);
}

function tile(c,x,y,w,h,color,dead){
 if(w<=0||h<=0)return;
 c.fillStyle=dead?wreckTone(color):color;
 c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h)));
}

function armorDamage(c,details,part,report,critical,dead){
 const {scrapes,breaches,debris,wheel}=details[part];
 const q=(x,y,w,h,color)=>tile(c,x,y,w,h,color,false);
 const scratch=dead?'#625c50':details.scrape,rim=dead?'#6c6050':details.rim;
 const soot=dead?'#252521':details.char,inside='#191b19';
 for(const [x,y] of scrapes){
  q(x-4,y,7,1,soot);q(x-2,y-1,5,1,scratch);q(x-1,y+1,3,1,rim);q(x+3,y-2,2,1,rim);
  report.scuffs++;
 }
 if(!critical)return;
 for(const [x,y] of breaches){
  q(x-8,y-2,5,5,soot);q(x-5,y-4,11,9,soot);q(x-3,y-5,5,11,soot);
  q(x-4,y-2,8,5,inside);q(x-2,y-3,5,8,inside);
  q(x-5,y-2,1,3,rim);q(x-4,y+3,5,1,rim);q(x+3,y-3,2,1,scratch);q(x+5,y+3,3,1,rim);
  q(x+7,y-4,1,2,soot);q(x-8,y+4,2,1,inside);
  if(dead){q(x-12,y-1,6,2,soot);q(x+5,y,7,2,soot);q(x-1,y+6,5,1,inside);}
  report.breaches++;
 }
 if(!dead)return;
 if(!debris){report.detachedPlates++;return;}
 const [wheelX,wheelY]=wheel;
 q(wheelX-7,wheelY-4,13,2,inside);q(wheelX-5,wheelY-2,10,1,rim);q(wheelX-2,wheelY-1,4,4,soot);
 report.missingWheels++;
 for(const [x,y] of debris){
  q(x-6,y-1,10,2,inside);q(x-8,y,15,1,inside);q(x-4,y-2,4,1,rim);q(x+3,y-1,3,1,soot);
  q(x-16,y,3,1,soot);q(x+9,y-1,2,1,soot);
  report.detachedPlates++;
 }
}

function barrel(r,pose,p,style,dead,from){
 const c=r.ctx,dx=pose.muzzle.x-from.x,dy=pose.muzzle.y-from.y;
 const reach=Math.hypot(dx,dy)/pose.scale;
 if(reach<2)return;
 c.save();c.translate(from.x,from.y);c.scale(pose.scale,pose.scale);c.rotate(Math.atan2(dy,dx));
 const q=(x,y,w,h,color)=>tile(c,x,y,w,h,color,dead);
 const bradley=style==='bradley',zbl=style==='zbl',main=bradley||zbl||style==='main';
 const sweep=main?Math.min(bradley?8:zbl?23:22,reach*.51):0;
 const collar=zbl?9:main&&!bradley?5:4;
 const begin=-1-pose.recoil*.7;
 if(main){
  // The original wedge joins the fixed cheek profile to the slimmer moving tube.
  c.fillStyle=dead?wreckTone(INK):INK;c.beginPath();
  c.moveTo(begin-2,-5);c.lineTo(sweep,-3);c.lineTo(sweep,3);c.lineTo(begin-2,6);c.closePath();c.fill();
  c.fillStyle=dead?wreckTone(p.metal):p.metal;c.beginPath();
  c.moveTo(begin,-4);c.lineTo(sweep,-2);c.lineTo(sweep,2);c.lineTo(begin,4);c.closePath();c.fill();
  q(begin+1,2,2,1,p.shadow);
 }
 const start=main?sweep-1:begin;
 q(start,-1,reach-start,3,INK);
 q(start+1,0,reach-start-collar,1,bradley?p.finish:p.metal);
 if(zbl){
  q(begin+3,-3,sweep-3,2,p.light);
  for(let x=begin+5;x<sweep-1;x+=4)q(x,-2,2,2,p.shadow);
  q(start+5,-1,1,3,p.shadow);q(reach-collar-5,-1,2,3,p.light);
 }
 if(dead){
  q(reach-4,-2,2,4,INK);q(reach-3,-1,2,2,p.shadow);q(reach-2,0,2,1,p.light);
 }else{
  q(reach-collar,-2,collar,4,INK);
  q(reach-collar+1,-1,collar-1,2,zbl?'#454844':main&&!bradley?p.metal:p.finish);
  q(reach-2,-1,1,2,p.shadow);
 }
 c.restore();
}

function angledTip(from,tip){
 return {x:tip.x,y:tip.y,angle:Math.atan2(tip.y-from.y,tip.x-from.x)};
}

function bradleyDetails(c,dead){
 const q=(x,y,w,h,color)=>tile(c,x,y,w,h,color,dead);
 const rim='#d7bc87',shade='#977e54',light='#e3c995';
 // The sheet retains the reference's three long panels and recessed handholds.
 q(-67,-24,99,1,rim);q(-43,-21,1,9,shade);q(-20,-21,1,9,shade);q(3,-21,1,9,shade);
 q(-63,-11,94,1,shade);q(-58,0,104,1,shade);
 for(const x of [-59,-43,-20,3,30]){
  q(x,-22,1,1,light);q(x+2,-13,1,1,shade);
 }
 for(const x of [-44,-2,41]){
  q(x-2,-5,1,3,INK);q(x+2,-5,1,3,INK);q(x-2,-2,5,1,INK);q(x-1,-2,3,1,rim);
 }
 // Dark glacis plate, rear access panel and fastening points.
 for(const y of [-23,-21,-19,-17])q(36,y,8,1,'#62615c');
 q(-65,-21,9,10,shade);q(-64,-20,7,8,'#b79c6b');q(-63,-19,5,1,light);q(-60,-15,2,1,INK);
 q(46,-19,5,1,rim);q(51,-16,6,1,rim);q(57,-13,6,1,rim);q(62,-10,6,1,rim);
}

function drawZblWheels(c,centers,y,angle,colors,dead,missing){
 const q=(x,y,w,h,color)=>tile(c,x,y,w,h,color,dead);
 for(const x of centers){
  if(dead&&x===missing)continue;
  for(let row=-14;row<=14;row++){
   const tread=Math.floor(Math.sqrt(14**2-row**2)),wall=Math.floor(Math.sqrt(Math.max(0,12**2-row**2)));
   const hub=Math.floor(Math.sqrt(Math.max(0,7**2-row**2)));
   q(x-tread,y+row,tread*2+1,1,'#171b1b');
   if(wall)q(x-wall,y+row,wall*2+1,1,row<4?'#383c3b':'#303533');
   if(hub)q(x-hub,y+row,hub*2+1,1,row<0?'#5d6057':'#51564d');
  }
  drawWheelHub(c,x,y,colors,angle,dead);
 }
}

function drawZblHardware(c,dead,turret){
 const q=(x,y,w,h,color)=>tile(c,x,y,w,h,color,dead);
 if(turret){
  for(const x of [-34,-21])for(const y of [-43,-36])q(x,y,1,1,'#6a664f');
  // Angled exhaust slots and the squat rear optical module.
  for(const [x,y] of [[9,-43],[7,-41],[5,-39],[3,-37]]){
   q(x,y,5,2,INK);q(x+1,y,3,1,'#8c8568');
  }
  q(-60,-54,8,5,INK);q(-59,-53,6,3,'#aaa27d');q(-59,-53,2,2,'#4d6b68');
  q(-56,-51,1,2,'#545c49');q(-60,-36,1,3,'#6d6951');q(-59,-36,2,1,'#e1d4ad');
  return;
 }
 for(const x of [-65,-36,-8,20,45]){q(x,-25,5,2,INK);q(x+1,-25,3,1,'#cabc94');}
 for(const x of [-37,18,46]){q(x,-24,1,12,'#676650');q(x+1,-24,1,11,'#b4a982');}
 q(-76,-21,3,4,'#484640');q(-75,-20,2,2,'#b06951');
 q(45,-27,2,10,INK);q(46,-27,1,8,'#656a5e');
 q(44,-31,5,5,INK);q(45,-30,3,3,'#535a53');q(45,-29,2,1,'#838779');
 q(62,-21,4,1,'#796f54');q(54,-22,2,1,'#dbcda4');
 q(72,-15,5,1,'#898d79');q(70,-14,3,1,'#97a093');
}

function clipBmptCannon(c){
 const {x,y}=BMPT_CANNON_PIVOT,extent=BMPT_CANNON_INSET+BMPT_CANNON_EXPOSED_LENGTH+4;
 const left=x-4,right=x+extent,bottom=bmptTurret.y+bmptTurretFront.length;
 // Limit the moving tube to the space in front of the armor at every profile row.
 c.beginPath();
 c.rect(left,y-extent,right-left,bmptTurret.y-y+extent);
 for(const [row,front] of bmptTurretFront.entries()){
  const edge=Math.max(left,front);
  c.rect(edge,bmptTurret.y+row,right-edge,1);
 }
 c.rect(left,bottom,right-left,y+extent-bottom);
 c.clip();
}

function bmptBarrel(r,v,autocannons,p,dead,body,bodyScale){
 const [front,rear]=autocannons;
 const frontShot=v.autocannons?.[0]?.lastShotAt??-Infinity,rearShot=v.autocannons?.[1]?.lastShotAt??-Infinity;
 const visibleCannonActor=frontShot===rearShot?(frontShot===-Infinity?null:1-(v.nextAutocannon??1)):(frontShot>rearShot?0:1);
 const visibleCannonRecoil=autocannons[visibleCannonActor]?.recoil??0;
 // The offset axes overlap in side elevation. Recoil follows the latest physical actor,
 // while the common visual barrel stays on its mount when firing alternates.
 const facing=front.facing,angle=facing===rear.facing?(front.angle+rear.angle)*.5:front.angle;
 const reach=BMPT_CANNON_INSET+BMPT_CANNON_EXPOSED_LENGTH*(dead?.68:1)-visibleCannonRecoil*.52;
 const root=BMPT_CANNON_PIVOT,muzzle={x:root.x+Math.cos(angle)*reach,y:root.y+Math.sin(angle)*reach};
 const c=r.ctx,screen=({x,y})=>({x:body.x+facing*x*bodyScale,y:body.y+y*bodyScale});
 c.save();c.translate(body.x,body.y);c.scale(facing*bodyScale,bodyScale);
 clipBmptCannon(c);
 barrel(r,{muzzle,recoil:visibleCannonRecoil,scale:1},p,'paired',dead,root);
 c.restore();
 const visibleCannonRoot=screen(root);
 return {visibleCannonBarrels:1,visibleCannonRecoil,visibleCannonActor,visibleCannonRoot,visibleCannonTip:angledTip(visibleCannonRoot,screen(muzzle))};
}

/** Art sits in hull space and reports visible muzzle positions separately from simulation axes. */
export function drawIfvSideProfile(r,v,{model,cannon,autocannons,roof,facing,dead,health,scale,upperTrackStep}){
 const c=r.ctx,center=r.project(v.x,v.z),bmpt=model==='BMPT',bradley=model==='Bradley',zbl=model==='ZBL',p=palettes[model],profile=sprites[model];
 const {centers,y:wheelY,colors:wheelColors}=roadWheels[model],roadWheelAngle=trackWheelAngle(v.trackDistance,dead);
 const details=armorDetails[model],baseScale=center.scale*2.4,sizeRatio=scale/baseScale;
 const bodyScale=scale*(bradley?BRADLEY_VISUAL_SCALE:1),visualScale=bodyScale/baseScale;
 const foot={x:r.snap(center.x),y:r.snap(center.y)+baseScale*details.trackBase};
 const body={x:foot.x,y:foot.y-bodyScale*details.trackBase};
 const scaleTip=point=>({x:foot.x+(point.x-foot.x)*sizeRatio,y:foot.y+(point.y-foot.y)*sizeRatio});
 const scalePose=pose=>({...pose,pivot:scaleTip(pose.pivot),muzzle:scaleTip(pose.muzzle),scale:pose.scale*sizeRatio});
 const damaged=dead||health<.65,critical=dead||health<.35;
 const stage=dead?'destroyed':critical?'critical':damaged?'damaged':'healthy';
 const damageVisual={stage,scuffs:0,breaches:0,detachedPlates:0,missingWheels:0,brokenGuns:dead?(bmpt||roof?2:1):0};
 if(r.groundVehicleShadow)r.groundVehicleShadow(v,374*visualScale,46*visualScale,zbl?'wheeled':undefined);
 else r.shadow(v.x,v.z,374*visualScale,46*visualScale);
 c.save();c.translate(body.x,body.y);c.scale(facing*bodyScale,bodyScale);
 drawArmorLayer(c,profile.hull,dead);
 if(bradley)bradleyDetails(c,dead);
 if(zbl){
  drawZblWheels(c,centers,wheelY,roadWheelAngle,wheelColors,dead,details.hull.wheel[0]);
  drawZblHardware(c,dead,false);
 }
 // Track links pass back under each road-wheel band.
 if(!dead&&!zbl){
  for(const x of centers)drawWheelHub(c,x,wheelY,wheelColors,roadWheelAngle,dead);
  const step=(8-upperTrackStep)%8;
  for(let x=-50+step;x<49;x+=8)tile(c,x,bmpt?17:16,3,1,bmpt?'#57554c':bradley?'#625e53':'#44484b',false);
 }
 if(damaged)armorDamage(c,details,'hull',damageVisual,critical,dead);
 c.restore();

 const turretFacing=cannon.facing;
 c.save();c.translate(body.x,body.y);c.scale(turretFacing*bodyScale,bodyScale);
 // The broad armor module stays level when the barrels elevate.
 drawArmorLayer(c,profile.turret,dead);
 if(zbl)drawZblHardware(c,dead,true);
 if(damaged)armorDamage(c,details,'turret',damageVisual,critical,dead);
 c.restore();
 const outlinePixels=details.outline?1:0,visualBounds=armorBounds(profile,outlinePixels,bodyScale,body,facing,turretFacing);
 const appearance={visualScale,visualBounds,outlinePixels,roadWheelAngle,damageVisual};
 if(bmpt){
  return {...bmptBarrel(r,v,autocannons,p,dead,body,bodyScale),...appearance};
 }
 const displayCannon=zbl?{...cannon}:scalePose(cannon);
 const from={x:body.x+turretFacing*(zbl?31:bradley?25:17)*bodyScale,y:body.y-(zbl?39:bradley?35:32)*bodyScale};
 if(bradley)displayCannon.scale*=BRADLEY_VISUAL_SCALE;
 if(dead){
  const {muzzle}=displayCannon;
  displayCannon.muzzle={x:from.x+(muzzle.x-from.x)*.66,y:from.y+(muzzle.y-from.y)*.66+2*bodyScale};
 }
 barrel(r,displayCannon,p,zbl?'zbl':bradley?'bradley':'main',dead,from);
 const roofBarrel=roof?drawRoofStation(r,body,turretFacing,bodyScale,roof,roofStations[model],dead):undefined;
 return {visibleCannonBarrels:1,visibleCannonRecoil:cannon.recoil,visibleCannonActor:0,visibleCannonTip:angledTip(from,displayCannon.muzzle),...appearance,roofBarrel,
  ...(roofBarrel?{visibleMachineGunMount:roofBarrel.seat,visibleMachineGunPivot:roofBarrel.root,visibleMachineGunTip:{...roofBarrel.muzzle,angle:roofBarrel.angle}}:{})};
}
