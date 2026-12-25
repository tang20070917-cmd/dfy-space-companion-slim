package local.dfy.space;
public class Check{
 public static void main(String[] args){
  for(int i=0;i<16;i++)if(Continuity.resume((i&1)!=0,(i&2)!=0,(i&4)!=0,(i&8)!=0)!=(i==15))throw new AssertionError();
  for(int i=-1;i<=100;i++){
   int delay=Continuity.interval(i);
   if(delay!=(i>=0&&i<=20?90:15))throw new AssertionError();
   if(Continuity.retry(false,5,delay)!=15000||Continuity.retry(true,5,delay)!=0||Continuity.retry(true,0,delay)<=0)throw new AssertionError();
  }
  System.out.println("PASS 16 recovery combinations, 102 battery levels and retries");
 }
}
