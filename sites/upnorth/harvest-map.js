/*
 * Michigan county geometry derived from U.S. Atlas / U.S. Census,
 * redistributed by Vega Datasets (us-10m.json), ISC License.
 * Copyright 2013-2019 Michael Bostock
 *
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 * OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 * THIS SOFTWARE.
 *
 * Michigan DNR 2025 Michigan Deer Harvest Reporting Summary, Table 7.
 * prior is the revised 2024 total in the same table.
 */
const HARVEST_2025 = [
{"id":26001,"name":"Alcona","antlered":2161,"antlerless":1626,"total":3787,"prior":4049,"path":"M656.6,409.7L660.8,426.7L656.6,450.3L609.7,450.7L609.7,409.9L656.6,409.7Z"},
{"id":26003,"name":"Alger","antlered":457,"antlerless":47,"total":504,"prior":537,"path":"M379.0,223.2L376.1,212.1L382.9,213.5L379.0,223.2ZM445.9,216.9L404.6,216.7L404.6,237.1L383.8,237.0L383.8,257.5L342.2,257.4L342.2,218.1L350.2,213.5L367.2,224.8L369.2,220.1L381.7,227.9L396.6,211.3L423.3,197.2L445.9,195.3L445.9,216.9Z"},
{"id":26005,"name":"Allegan","antlered":3070,"antlerless":3155,"total":6225,"prior":6026,"path":"M452.8,654.5L472.4,654.5L472.7,695.0L454.2,695.2L412.0,695.3L417.4,654.5L452.8,654.5Z"},
{"id":26007,"name":"Alpena","antlered":2235,"antlerless":1332,"total":3567,"prior":3699,"path":"M651.0,368.8L657.2,386.9L645.9,388.1L647.4,401.3L656.6,409.7L609.7,409.9L610.3,369.5L651.0,368.8Z"},
{"id":26009,"name":"Antrim","antlered":1019,"antlerless":937,"total":1956,"prior":2393,"path":"M529.4,379.5L530.3,409.7L493.8,409.5L489.9,415.1L481.0,409.5L487.2,385.3L485.4,368.8L499.1,369.0L499.1,379.3L529.4,379.5Z"},
{"id":26011,"name":"Arenac","antlered":2026,"antlerless":1293,"total":3319,"prior":3028,"path":"M636.4,491.1L634.9,504.4L626.9,511.6L613.2,511.0L607.9,520.7L596.6,520.5L596.6,510.6L586.5,510.6L586.5,491.3L610.0,491.3L636.4,491.1Z"},
{"id":26013,"name":"Baraga","antlered":450,"antlerless":123,"total":573,"prior":550,"path":"M265.5,169.3L265.5,186.4L270.0,196.5L259.6,196.6L259.6,226.9L212.9,226.8L212.9,176.2L223.3,176.2L223.3,166.1L231.6,166.1L231.6,186.7L249.2,166.9L265.5,169.3Z"},
{"id":26015,"name":"Barry","antlered":1829,"antlerless":1760,"total":3589,"prior":4304,"path":"M511.0,654.1L511.6,695.0L492.9,695.2L472.7,695.0L472.4,654.5L492.0,654.3L511.0,654.1Z"},
{"id":26017,"name":"Bay","antlered":1287,"antlerless":989,"total":2276,"prior":1990,"path":"M607.9,520.7L604.0,538.2L608.5,549.2L625.1,558.2L625.4,571.3L615.6,566.1L596.0,565.9L586.5,560.7L586.5,530.6L586.5,510.6L596.6,510.6L596.6,520.5L607.9,520.7Z"},
{"id":26019,"name":"Benzie","antlered":696,"antlerless":617,"total":1313,"prior":1389,"path":"M450.1,419.5L449.8,450.2L415.3,449.5L414.4,428.1L428.7,419.0L450.1,419.5Z"},
{"id":26021,"name":"Berrien","antlered":1269,"antlerless":1185,"total":2454,"prior":2664,"path":"M416.2,736.0L415.9,772.5L391.2,772.5L366.6,772.5L382.3,758.3L395.7,729.4L404.6,715.9L416.2,715.9L416.2,736.0Z"},
{"id":26023,"name":"Branch","antlered":2502,"antlerless":2669,"total":5171,"prior":4915,"path":"M531.8,736.0L532.1,772.5L501.2,772.5L493.5,772.5L493.2,736.0L531.8,736.0Z"},
{"id":26025,"name":"Calhoun","antlered":2866,"antlerless":2707,"total":5573,"prior":5253,"path":"M540.7,695.0L541.6,736.2L531.8,736.0L493.2,736.0L492.9,695.2L511.6,695.0L540.7,695.0Z"},
{"id":26027,"name":"Cass","antlered":832,"antlerless":841,"total":1673,"prior":1950,"path":"M454.2,736.3L454.5,768.6L452.5,772.6L429.6,772.5L415.9,772.5L416.2,736.0L454.2,736.3Z"},
{"id":26029,"name":"Charlevoix","antlered":832,"antlerless":516,"total":1348,"prior":1618,"path":"M509.5,350.3L516.3,360.3L539.8,359.2L539.5,369.5L539.5,379.7L529.4,379.5L499.1,379.3L499.1,369.0L485.4,368.8L486.6,361.7L500.0,351.2L509.5,350.3ZM470.9,326.1L465.8,324.7L470.6,304.2L475.9,304.7L477.1,321.0L470.9,326.1Z"},
{"id":26031,"name":"Cheboygan","antlered":1238,"antlerless":632,"total":1870,"prior":2196,"path":"M583.5,319.8L579.4,319.8L579.9,369.9L569.8,369.9L539.5,369.5L539.8,359.2L539.8,300.8L560.3,316.2L573.1,315.3L583.5,319.8Z"},
{"id":26033,"name":"Chippewa","antlered":856,"antlerless":127,"total":983,"prior":1061,"path":"M636.1,285.1L631.1,280.9L612.9,280.3L627.5,271.9L623.9,264.1L635.5,266.3L643.8,277.0L636.1,285.1ZM590.4,236.4L585.9,236.8L578.5,218.2L589.2,213.9L584.4,227.7L590.4,236.4ZM574.9,220.1L575.5,220.6L576.1,221.3L585.3,246.7L581.7,256.8L598.1,260.4L594.5,265.4L608.5,278.1L590.9,278.1L582.6,277.8L581.1,277.8L580.5,267.6L570.4,267.6L570.1,257.5L508.3,257.5L508.0,247.3L497.9,247.3L497.9,187.6L521.1,185.5L515.2,194.3L515.2,219.4L534.5,223.8L548.1,219.3L551.1,227.6L572.2,217.2L574.9,220.1Z"},
{"id":26035,"name":"Clare","antlered":2310,"antlerless":1771,"total":4081,"prior":4216,"path":"M529.7,491.3L549.9,491.5L550.2,531.9L510.1,532.0L510.4,491.0L529.7,491.3Z"},
{"id":26037,"name":"Clinton","antlered":3302,"antlerless":3208,"total":6510,"prior":6288,"path":"M569.8,613.5L570.1,653.6L550.5,654.3L530.9,654.3L530.9,613.4L569.8,613.5Z"},
{"id":26039,"name":"Crawford","antlered":706,"antlerless":829,"total":1535,"prior":2106,"path":"M569.5,410.1L569.5,450.9L530.0,450.4L530.3,409.7L569.5,410.1Z"},
{"id":26041,"name":"Delta","antlered":2113,"antlerless":1093,"total":3206,"prior":3449,"path":"M342.2,257.4L383.8,257.5L394.2,257.5L394.2,288.1L396.6,304.4L382.9,315.5L375.2,314.9L390.9,293.3L370.1,292.3L365.1,308.7L354.7,314.8L351.7,295.7L348.7,306.2L337.4,315.7L330.0,328.7L325.0,328.7L325.0,287.9L321.1,277.8L331.8,277.8L332.1,257.4L342.2,257.4Z"},
{"id":26043,"name":"Dickinson","antlered":1211,"antlerless":636,"total":1847,"prior":2047,"path":"M300.9,277.6L300.9,287.9L294.3,287.9L294.3,308.5L281.9,308.5L264.3,301.7L264.3,301.7L257.8,296.9L259.6,285.2L259.6,247.2L300.9,247.2L300.9,277.6Z"},
{"id":26045,"name":"Eaton","antlered":2867,"antlerless":2784,"total":5651,"prior":5568,"path":"M530.9,654.3L550.5,654.3L550.5,695.0L540.7,695.0L511.6,695.0L511.0,654.1L530.9,654.3Z"},
{"id":26047,"name":"Emmet","antlered":706,"antlerless":446,"total":1152,"prior":1288,"path":"M539.8,300.8L539.8,359.2L516.3,360.3L509.5,350.3L523.8,343.7L514.0,342.0L507.7,325.3L522.6,308.1L539.8,300.8Z"},
{"id":26049,"name":"Genesee","antlered":2862,"antlerless":2027,"total":4889,"prior":4201,"path":"M645.0,601.2L645.6,641.4L626.0,642.4L626.0,652.8L606.7,652.9L606.1,611.7L606.1,601.5L625.4,601.4L645.0,601.2Z"},
{"id":26051,"name":"Gladwin","antlered":2433,"antlerless":1981,"total":4414,"prior":4346,"path":"M586.5,491.3L586.5,510.6L586.5,530.6L550.2,531.9L549.9,491.5L569.8,491.5L586.5,491.3Z"},
{"id":26053,"name":"Gogebic","antlered":382,"antlerless":60,"total":442,"prior":379,"path":"M187.1,237.0L187.1,264.6L178.7,259.8L109.5,240.9L109.5,242.3L109.5,240.9L93.4,236.6L85.7,217.2L69.1,209.8L101.5,197.0L112.8,186.4L114.8,206.6L125.0,206.7L125.0,216.9L156.2,216.9L156.2,237.0L187.1,237.0Z"},
{"id":26055,"name":"Grand Traverse","antlered":923,"antlerless":866,"total":1789,"prior":2139,"path":"M481.0,409.5L489.9,415.1L489.9,450.3L449.8,450.2L450.1,419.5L464.3,419.4L468.5,420.2L470.9,405.2L478.3,394.1L473.9,422.7L481.0,409.5Z"},
{"id":26057,"name":"Gratiot","antlered":3192,"antlerless":2933,"total":6125,"prior":5919,"path":"M549.9,572.8L569.8,572.8L569.8,612.3L569.8,613.5L530.9,613.4L530.3,572.7L549.9,572.8Z"},
{"id":26059,"name":"Hillsdale","antlered":3247,"antlerless":3367,"total":6614,"prior":6246,"path":"M570.1,735.8L570.4,778.7L567.2,778.9L533.6,780.0L532.1,772.5L531.8,736.0L541.6,736.2L570.1,735.8Z"},
{"id":26061,"name":"Houghton","antlered":587,"antlerless":239,"total":826,"prior":931,"path":"M217.4,132.7L218.0,135.6L218.0,144.3L226.9,146.1L226.3,156.6L233.1,160.1L231.6,166.1L223.3,166.1L223.3,176.2L212.9,176.2L212.9,226.8L187.1,226.9L187.4,196.4L197.5,196.5L191.8,186.4L191.8,155.2L196.0,146.8L217.4,132.7ZM250.4,135.5L248.6,143.0L233.1,160.1L233.1,147.9L218.3,144.0L218.0,135.6L217.4,132.7L226.6,125.4L226.9,125.4L244.4,125.4L250.4,135.5Z"},
{"id":26063,"name":"Huron","antlered":2761,"antlerless":2379,"total":5140,"prior":5072,"path":"M715.8,546.5L673.3,548.2L644.4,549.2L644.4,542.1L651.6,520.7L661.4,513.1L677.1,510.1L689.3,502.1L704.8,511.4L715.2,536.1L715.8,546.5Z"},
{"id":26065,"name":"Ingham","antlered":2664,"antlerless":2607,"total":5271,"prior":5335,"path":"M587.4,653.5L588.6,694.6L550.5,695.0L550.5,654.3L570.1,653.6L587.4,653.5Z"},
{"id":26067,"name":"Ionia","antlered":2876,"antlerless":3002,"total":5878,"prior":6000,"path":"M530.9,613.4L530.9,654.3L511.0,654.1L492.0,654.3L491.7,613.4L530.9,613.4Z"},
{"id":26069,"name":"Iosco","antlered":1572,"antlerless":1294,"total":2866,"prior":2850,"path":"M656.6,450.3L655.7,470.4L647.4,479.2L638.8,480.4L636.4,491.1L610.0,491.3L609.7,450.7L656.6,450.3Z"},
{"id":26071,"name":"Iron","antlered":1027,"antlerless":553,"total":1580,"prior":1704,"path":"M212.9,226.8L259.6,226.9L259.6,247.2L259.6,285.2L227.2,274.0L212.6,274.4L191.8,267.4L187.1,264.6L187.1,237.0L187.1,226.9L212.9,226.8Z"},
{"id":26073,"name":"Isabella","antlered":2891,"antlerless":2239,"total":5130,"prior":5063,"path":"M550.2,531.9L549.9,572.8L530.3,572.7L510.4,572.7L510.1,532.0L550.2,531.9Z"},
{"id":26075,"name":"Jackson","antlered":3244,"antlerless":3164,"total":6408,"prior":7626,"path":"M588.6,694.6L589.5,694.6L589.5,736.0L570.1,735.8L541.6,736.2L540.7,695.0L550.5,695.0L588.6,694.6Z"},
{"id":26077,"name":"Kalamazoo","antlered":1814,"antlerless":1487,"total":3301,"prior":3111,"path":"M492.9,695.2L493.2,736.0L454.2,736.3L454.2,695.2L472.7,695.0L492.9,695.2Z"},
{"id":26079,"name":"Kalkaska","antlered":666,"antlerless":632,"total":1298,"prior":1834,"path":"M530.3,409.7L530.0,450.4L489.9,450.3L489.9,415.1L493.8,409.5L530.3,409.7Z"},
{"id":26081,"name":"Kent","antlered":2337,"antlerless":1811,"total":4148,"prior":4115,"path":"M491.7,613.4L492.0,654.3L472.4,654.5L452.8,654.5L452.2,603.3L452.2,593.0L470.9,592.8L491.7,592.9L491.7,613.4Z"},
{"id":26083,"name":"Keweenaw","antlered":113,"antlerless":5,"total":118,"prior":161,"path":"M281.6,103.4L293.2,111.8L272.7,113.5L274.1,119.3L250.4,135.5L244.4,125.4L226.9,125.4L226.9,125.4L238.5,112.9L251.3,106.2L281.6,103.4ZM215.3,26.4L234.0,20.0L212.9,40.9L186.2,52.6L193.0,54.8L172.8,62.5L167.2,59.2L171.9,49.4L201.0,35.9L215.3,26.4Z"},
{"id":26085,"name":"Lake","antlered":928,"antlerless":888,"total":1816,"prior":2341,"path":"M431.4,490.6L449.5,491.0L470.9,490.9L470.9,531.8L431.7,531.8L431.4,490.6Z"},
{"id":26087,"name":"Lapeer","antlered":3655,"antlerless":3300,"total":6955,"prior":6709,"path":"M683.4,609.2L684.6,639.7L674.8,640.4L645.6,641.4L645.0,601.2L653.9,599.7L653.9,589.5L673.3,589.0L683.1,593.9L683.4,609.2Z"},
{"id":26089,"name":"Leelanau","antlered":890,"antlerless":747,"total":1637,"prior":1582,"path":"M434.3,386.8L429.9,375.2L436.7,376.8L434.3,386.8ZM464.3,419.4L450.1,419.5L428.7,419.0L429.0,404.6L441.5,396.8L450.7,399.2L466.4,371.4L470.6,386.2L463.7,407.8L464.3,419.4Z"},
{"id":26091,"name":"Lenawee","antlered":2775,"antlerless":2861,"total":5636,"prior":4675,"path":"M619.2,734.7L620.1,776.8L610.3,777.2L570.4,778.7L570.1,735.8L589.5,736.0L619.2,734.7Z"},
{"id":26093,"name":"Livingston","antlered":2877,"antlerless":2451,"total":5328,"prior":4796,"path":"M626.0,652.8L628.1,693.9L589.5,694.6L588.6,694.6L587.4,653.5L606.7,652.9L626.0,652.8Z"},
{"id":26095,"name":"Luce","antlered":223,"antlerless":37,"total":260,"prior":262,"path":"M497.9,187.6L497.9,247.3L445.9,247.4L445.9,216.9L445.9,195.3L475.6,196.9L497.9,187.6Z"},
{"id":26097,"name":"Mackinac","antlered":698,"antlerless":88,"total":786,"prior":775,"path":"M565.7,308.7L552.9,297.1L570.7,302.7L565.7,308.7ZM581.1,277.8L546.1,269.8L539.2,283.0L538.0,294.9L516.1,274.5L483.1,264.0L472.7,266.7L463.5,279.9L445.9,279.7L445.9,247.4L497.9,247.3L508.0,247.3L508.3,257.5L570.1,257.5L570.4,267.6L580.5,267.6L581.1,277.8Z"},
{"id":26099,"name":"Macomb","antlered":1161,"antlerless":1046,"total":2207,"prior":2086,"path":"M707.4,664.0L698.2,670.1L700.9,677.9L693.5,683.1L693.8,691.6L676.2,692.0L674.8,640.4L684.6,639.7L704.8,639.3L707.4,664.0Z"},
{"id":26101,"name":"Manistee","antlered":1333,"antlerless":1067,"total":2400,"prior":2739,"path":"M449.8,450.2L449.5,491.0L431.4,490.6L402.5,489.3L412.6,469.7L415.3,449.5L449.8,450.2Z"},
{"id":26103,"name":"Marquette","antlered":1241,"antlerless":254,"total":1495,"prior":1656,"path":"M342.2,218.1L342.2,257.4L332.1,257.4L331.8,277.8L321.1,277.8L300.9,277.6L300.9,247.2L259.6,247.2L259.6,226.9L259.6,196.6L270.0,196.5L265.5,186.4L265.5,169.3L277.7,169.6L299.7,181.1L303.9,191.0L326.7,218.6L342.2,218.1Z"},
{"id":26105,"name":"Mason","antlered":1982,"antlerless":2109,"total":4091,"prior":4205,"path":"M431.4,490.6L431.7,531.8L399.0,531.4L397.8,516.3L392.1,505.0L402.5,489.3L431.4,490.6Z"},
{"id":26107,"name":"Mecosta","antlered":2477,"antlerless":1812,"total":4289,"prior":4704,"path":"M510.1,532.0L510.4,572.7L470.9,572.5L470.9,531.8L510.1,532.0Z"},
{"id":26109,"name":"Menominee","antlered":3138,"antlerless":1803,"total":4941,"prior":5290,"path":"M321.1,277.8L325.0,287.9L325.0,328.7L330.0,328.7L325.0,343.3L301.5,377.5L303.0,381.9L300.9,381.2L290.5,370.0L298.2,353.7L278.3,351.5L286.3,334.1L282.8,326.5L287.2,314.3L281.9,308.5L294.3,308.5L294.3,287.9L300.9,287.9L300.9,277.6L321.1,277.8Z"},
{"id":26111,"name":"Midland","antlered":2506,"antlerless":1907,"total":4413,"prior":3868,"path":"M586.5,530.6L586.5,560.7L585.9,570.9L569.8,572.8L549.9,572.8L550.2,531.9L586.5,530.6Z"},
{"id":26113,"name":"Missaukee","antlered":1213,"antlerless":1256,"total":2469,"prior":2956,"path":"M530.0,450.4L529.7,491.3L510.4,491.0L489.9,490.9L489.9,450.3L530.0,450.4Z"},
{"id":26115,"name":"Monroe","antlered":1330,"antlerless":1065,"total":2395,"prior":2133,"path":"M666.7,740.4L656.6,752.1L643.3,775.7L620.1,776.8L619.2,734.7L638.5,734.5L658.7,733.3L666.7,740.4Z"},
{"id":26117,"name":"Montcalm","antlered":3813,"antlerless":3245,"total":7058,"prior":6613,"path":"M510.4,572.7L530.3,572.7L530.9,613.4L491.7,613.4L491.7,592.9L470.9,592.8L470.9,572.5L510.4,572.7Z"},
{"id":26119,"name":"Montmorency","antlered":1193,"antlerless":1168,"total":2361,"prior":2699,"path":"M610.3,369.5L609.7,409.9L569.5,410.1L569.8,369.9L579.9,369.9L610.3,369.5Z"},
{"id":26121,"name":"Muskegon","antlered":1506,"antlerless":1243,"total":2749,"prior":2918,"path":"M431.4,572.6L431.7,593.0L452.2,593.0L452.2,603.3L442.3,603.2L442.3,613.4L412.3,613.4L401.3,588.9L396.6,572.1L431.4,572.6Z"},
{"id":26123,"name":"Newaygo","antlered":2938,"antlerless":2696,"total":5634,"prior":6823,"path":"M470.9,531.8L470.9,572.5L470.9,592.8L452.2,593.0L431.7,593.0L431.4,572.6L431.7,531.8L470.9,531.8Z"},
{"id":26125,"name":"Oakland","antlered":2225,"antlerless":1535,"total":3760,"prior":2957,"path":"M676.2,692.0L637.0,693.5L628.1,693.9L626.0,652.8L626.0,642.4L645.6,641.4L674.8,640.4L676.2,692.0Z"},
{"id":26127,"name":"Oceana","antlered":2289,"antlerless":2159,"total":4448,"prior":4538,"path":"M431.7,531.8L431.4,572.6L396.6,572.1L390.0,555.0L399.0,531.4L431.7,531.8Z"},
{"id":26129,"name":"Ogemaw","antlered":2063,"antlerless":1849,"total":3912,"prior":4033,"path":"M609.7,450.7L610.0,491.3L586.5,491.3L569.8,491.5L569.5,450.9L609.7,450.7Z"},
{"id":26131,"name":"Ontonagon","antlered":625,"antlerless":87,"total":712,"prior":675,"path":"M187.1,226.9L187.1,237.0L156.2,237.0L156.2,216.9L125.0,216.9L125.0,206.7L114.8,206.6L112.8,186.4L120.8,180.2L151.1,177.6L166.0,170.2L176.4,159.6L191.8,155.2L191.8,186.4L197.5,196.5L187.4,196.4L187.1,226.9Z"},
{"id":26133,"name":"Osceola","antlered":2217,"antlerless":1895,"total":4112,"prior":4546,"path":"M489.9,490.9L510.4,491.0L510.1,532.0L470.9,531.8L470.9,490.9L489.9,490.9Z"},
{"id":26135,"name":"Oscoda","antlered":791,"antlerless":796,"total":1587,"prior":2281,"path":"M609.7,409.9L609.7,450.7L569.5,450.9L569.5,410.1L609.7,409.9Z"},
{"id":26137,"name":"Otsego","antlered":732,"antlerless":455,"total":1187,"prior":1577,"path":"M569.8,369.9L569.5,410.1L530.3,409.7L529.4,379.5L539.5,379.7L539.5,369.5L569.8,369.9Z"},
{"id":26139,"name":"Ottawa","antlered":1843,"antlerless":1691,"total":3534,"prior":3246,"path":"M452.2,603.3L452.8,654.5L417.4,654.5L416.8,634.4L412.3,613.4L442.3,613.4L442.3,603.2L452.2,603.3Z"},
{"id":26141,"name":"Presque Isle","antlered":2109,"antlerless":1249,"total":3358,"prior":3645,"path":"M651.0,368.8L610.3,369.5L579.9,369.9L579.4,319.8L583.5,319.8L590.9,333.7L607.9,336.3L613.2,342.2L651.6,361.3L651.0,368.8Z"},
{"id":26143,"name":"Roscommon","antlered":1043,"antlerless":951,"total":1994,"prior":2201,"path":"M569.5,450.9L569.8,491.5L549.9,491.5L529.7,491.3L530.0,450.4L569.5,450.9Z"},
{"id":26145,"name":"Saginaw","antlered":4509,"antlerless":3499,"total":8008,"prior":6825,"path":"M625.4,571.3L625.4,601.4L606.1,601.5L606.1,611.7L569.8,612.3L569.8,572.8L585.9,570.9L586.5,560.7L596.0,565.9L615.6,566.1L625.4,571.3Z"},
{"id":26151,"name":"Sanilac","antlered":4001,"antlerless":4134,"total":8135,"prior":8998,"path":"M724.4,607.5L683.4,609.2L683.1,593.9L673.3,589.0L673.3,548.2L715.8,546.5L721.4,576.1L724.4,607.5Z"},
{"id":26153,"name":"Schoolcraft","antlered":652,"antlerless":109,"total":761,"prior":746,"path":"M445.9,216.9L445.9,247.4L445.9,279.7L440.9,284.7L418.3,280.3L408.8,285.5L404.3,301.0L396.6,304.4L394.2,288.1L394.2,257.5L383.8,257.5L383.8,237.0L404.6,237.1L404.6,216.7L445.9,216.9Z"},
{"id":26155,"name":"Shiawassee","antlered":3170,"antlerless":2918,"total":6088,"prior":5871,"path":"M606.1,611.7L606.7,652.9L587.4,653.5L570.1,653.6L569.8,613.5L569.8,612.3L606.1,611.7Z"},
{"id":26147,"name":"St. Clair","antlered":3120,"antlerless":2657,"total":5777,"prior":6108,"path":"M707.4,664.0L704.8,639.3L684.6,639.7L683.4,609.2L724.4,607.5L730.9,625.8L721.4,673.1L707.4,664.0Z"},
{"id":26149,"name":"St. Joseph","antlered":1068,"antlerless":1170,"total":2238,"prior":2082,"path":"M493.2,736.0L493.5,772.5L462.9,772.6L452.5,772.6L454.5,768.6L454.2,736.3L493.2,736.0Z"},
{"id":26157,"name":"Tuscola","antlered":3375,"antlerless":3136,"total":6511,"prior":6630,"path":"M644.4,542.1L644.4,549.2L673.3,548.2L673.3,589.0L653.9,589.5L653.9,599.7L645.0,601.2L625.4,601.4L625.4,571.3L625.1,558.2L640.6,541.2L644.4,542.1Z"},
{"id":26159,"name":"Van Buren","antlered":1906,"antlerless":1663,"total":3569,"prior":3633,"path":"M454.2,695.2L454.2,736.3L416.2,736.0L416.2,715.9L404.6,715.9L412.0,695.3L454.2,695.2Z"},
{"id":26161,"name":"Washtenaw","antlered":2291,"antlerless":1946,"total":4237,"prior":4896,"path":"M638.5,734.5L619.2,734.7L589.5,736.0L589.5,694.6L628.1,693.9L637.0,693.5L638.5,734.5Z"},
{"id":26163,"name":"Wayne","antlered":438,"antlerless":237,"total":675,"prior":525,"path":"M693.8,691.6L692.3,698.5L676.5,707.9L667.3,732.0L666.7,740.4L658.7,733.3L638.5,734.5L637.0,693.5L676.2,692.0L693.8,691.6Z"},
{"id":26165,"name":"Wexford","antlered":850,"antlerless":799,"total":1649,"prior":2207,"path":"M489.9,450.3L489.9,490.9L470.9,490.9L449.5,491.0L449.8,450.2L489.9,450.3Z"}];
(function () {
  'use strict';
  const data = HARVEST_2025;
  const svg = document.getElementById('harvest-map-svg');
  const select = document.getElementById('harvest-county-select');
  const primarySelect = document.getElementById('county-select');
  const count = document.getElementById('harvest-county-total');
  const antlered = document.getElementById('harvest-antlered');
  const antlerless = document.getElementById('harvest-antlerless');
  const countyName = document.getElementById('harvest-county-name');
  const stateTotal = document.getElementById('harvest-state-total');
  if (!svg || !select || !primarySelect || !count || !antlered || !antlerless || !countyName || !stateTotal) return;

  const number = new Intl.NumberFormat('en-US');
  const ns = 'http://www.w3.org/2000/svg';
  const byName = new Map(data.map(item => [item.name, item]));
  const paths = new Map();
  const shade = total => total < 1000 ? 'hm-bin-1'
    : total < 2500 ? 'hm-bin-2'
    : total < 5000 ? 'hm-bin-3'
    : total < 7500 ? 'hm-bin-4' : 'hm-bin-5';

  for (const item of data) {
    const option = document.createElement('option');
    option.value = item.name;
    option.textContent = item.name + ' County';
    select.appendChild(option);

    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', item.path);
    path.setAttribute('class', 'hm-county ' + shade(item.total));
    path.setAttribute('fill-rule', 'evenodd');
    const title = document.createElementNS(ns, 'title');
    title.textContent = item.name + ' County: ' + number.format(item.total) + ' reported deer in 2025';
    path.appendChild(title);
    path.addEventListener('click', () => showCounty(item.name));
    svg.appendChild(path);
    paths.set(item.name, path);
  }

  function showCounty(name) {
    const item = byName.get(name);
    if (!item) return;
    select.value = item.name;
    countyName.textContent = item.name + ' County';
    const pct=(item.total/item.prior-1)*100;
    document.getElementById('harvest-change').textContent =
      (pct>0?'Up ':pct<0?'Down ':'Unchanged · ')+Math.abs(pct).toFixed(1)+'% from '+number.format(item.prior)+' in 2024';
    count.textContent = number.format(item.total);
    antlered.textContent = number.format(item.antlered);
    antlerless.textContent = number.format(item.antlerless);
    for (const [key, path] of paths) path.classList.toggle('hm-selected', key === item.name);
    const selected = paths.get(item.name);
    if (selected) svg.appendChild(selected);
  }

  select.addEventListener('change', () => showCounty(select.value));
  primarySelect.addEventListener('change', () => showCounty(primarySelect.value));
  stateTotal.textContent = number.format(data.reduce((sum, item) => sum + item.total, 0));
  showCounty(byName.has(primarySelect.value) ? primarySelect.value : data[0].name);
})();

