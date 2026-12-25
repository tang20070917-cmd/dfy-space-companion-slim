package local.dfy.space;
import android.content.*;
import android.app.*;
import static android.Manifest.permission.*;
public class Restore extends BroadcastReceiver{
 static SharedPreferences prefs(Context c){return c.getSharedPreferences("route",0);}
 static boolean allowed(Context c){
  NotificationManager n=c.getSystemService(NotificationManager.class);
  NotificationChannel ch=n.getNotificationChannel("route");
  return c.checkSelfPermission(ACCESS_FINE_LOCATION)==0&&n.areNotificationsEnabled()&&(ch==null||ch.getImportance()!=0);
 }
 public void onReceive(Context c,Intent i){
  SharedPreferences p=prefs(c);
  
  if("stop".equals(i.getAction())){
   p.edit().putBoolean("on",false).putString("msg","已停止").commit();
   c.getSystemService(NotificationManager.class).cancel(73);
   c.stopService(new Intent(c,Tracker.class));return;
  }
  if(!p.getBoolean("on",false)||!Intent.ACTION_BOOT_COMPLETED.equals(i.getAction())||!p.getBoolean("boot",true))return;
  if(Continuity.resume(p.getBoolean("on",false),p.getBoolean("boot",true),allowed(c),c.checkSelfPermission(ACCESS_BACKGROUND_LOCATION)==0)){
   try{c.startForegroundService(new Intent(c,Tracker.class));return;}catch(RuntimeException ignored){}
  }
  warn(c,"开机未恢复，请检查权限后重新开启");
 }
 static void warn(Context c,String reason){
  prefs(c).edit().putString("msg",reason).apply();
  NotificationManager n=c.getSystemService(NotificationManager.class);
  if(!n.areNotificationsEnabled())return;
  try{
   n.createNotificationChannel(new NotificationChannel("route_notice","行程中断提醒",3));
   PendingIntent open=PendingIntent.getActivity(c,70,new Intent(c,Route.class),PendingIntent.FLAG_IMMUTABLE);
   n.notify(73,new Notification.Builder(c,"route_notice").setContentTitle("大肥鱼 · 定位未运行").setContentText(reason).setSmallIcon(android.R.drawable.ic_dialog_info).setContentIntent(open).setAutoCancel(true).build());
  }catch(RuntimeException ignored){}
 }
}
