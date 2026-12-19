// Start and finish the cross-field routes clear of the current rear defenses.
export function stagingX(game,team,radius){
 const facing=team===1?-1:1;
 const bags=game.covers.filter(c=>c.team===team&&c.rearDefense&&c.type==='sandbag');
 const forwardEdge=Math.max(...bags.map(bag=>bag.x*facing+bag.w/2));
 return (forwardEdge+radius+12)*facing;
}
