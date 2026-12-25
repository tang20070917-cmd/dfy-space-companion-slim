package local.dfy.space;
final class Continuity {
 static boolean resume(boolean enabled,boolean boot,boolean consent,boolean background){
  return enabled&&boot&&consent&&background;
 }
 static int interval(int battery){return battery>=0&&battery<=20?90:15;}
 static int retry(boolean success,long count,int interval){
  if(!success)return 15000;
  return count>0?0:interval==90?90000:45000;
 }
}
