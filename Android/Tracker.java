package local.dfy.space;
import android.app.*;
import android.os.*;
import android.content.*;
import android.location.*;
import android.net.*;
import android.database.*;
import android.database.sqlite.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.util.concurrent.*;
import org.json.*;
public class Tracker extends Service implements LocationListener{
 static volatile boolean live;
 volatile boolean active,busy;
 volatile HttpsURLConnection conn;
 SharedPreferences p;SQLiteDatabase db;LocationManager lm;NotificationManager n;
 Handler h=new Handler(Looper.getMainLooper());
 ExecutorService worker=Executors.newSingleThreadExecutor();
 ConnectivityManager cm;
 final ConnectivityManager.NetworkCallback changes=new ConnectivityManager.NetworkCallback(){
  public void onAvailable(Network network){if(active){next=0;sync();}}
  public void onLost(Network network){if(active)next=0;}
 };
 int interval;long next;String gps="正在搜星";
 public IBinder onBind(Intent i){return null;}
 static int battery(Context c){int v=c.getSystemService(BatteryManager.class).getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);return v>=0&&v<=100?v:-1;}
 static String network(Context c){
  ConnectivityManager m=c.getSystemService(ConnectivityManager.class);
  NetworkCapabilities a=m.getNetworkCapabilities(m.getActiveNetwork());
  if(a==null)return "离线";
  return a.hasTransport(1)?"Wi-Fi":a.hasTransport(0)?"移动网络":a.hasTransport(4)?"VPN":"其他网络";
 }
 Notification note(){
  PendingIntent open=PendingIntent.getActivity(this,67,new Intent(this,Route.class),PendingIntent.FLAG_IMMUTABLE);
  PendingIntent stop=PendingIntent.getBroadcast(this,68,new Intent(this,Restore.class).setAction("stop"),PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,"route").setContentTitle("大肥鱼 · 持续定位中").setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentIntent(open).setOngoing(true).setOnlyAlertOnce(true).setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE).setContentText(gps+" · 待传 "+p.getLong("count",0)+" · "+p.getString("msg","")).addAction(0,"停止共享",stop).build();
 }
 void fail(String msg){if(p.getBoolean("on",false))Restore.warn(this,msg);p.edit().putString("msg",msg).putBoolean("on",false).commit();stopSelf();}
 public int onStartCommand(Intent i,int flags,int id){
  p=Restore.prefs(this);
  if(!p.getBoolean("on",false)||!Restore.allowed(this)){fail("已停，请检查权限");return START_NOT_STICKY;}
  if(active)return START_STICKY;
  try{
   n=getSystemService(NotificationManager.class);
   n.createNotificationChannel(new NotificationChannel("route","定位共享状态",2));
   n.createNotificationChannel(new NotificationChannel("hello","行程问候",3));
   startForeground(71,note());
   lm=getSystemService(LocationManager.class);
   db=openOrCreateDatabase("journey",0,null);
   db.execSQL("CREATE TABLE IF NOT EXISTS q(t INTEGER PRIMARY KEY,x REAL,y REAL,a REAL)");
   count();live=active=true;n.cancel(73);
   cm=getSystemService(ConnectivityManager.class);
   try{cm.registerDefaultNetworkCallback(changes,h);}catch(RuntimeException ignored){cm=null;}
   h.post(loop);return START_STICKY;
  }catch(Exception e){fail("系统阻止启动或存储异常");return START_NOT_STICKY;}
 }
 long count(){long v=DatabaseUtils.queryNumEntries(db,"q");p.edit().putLong("count",v).apply();return v;}
 public void onLocationChanged(Location l){
  if(!active||!p.getBoolean("on",false)||!Restore.allowed(this)||!l.hasAccuracy()||l.getAccuracy()>100||l.getElapsedRealtimeAgeMillis()>120000)return;
  try{
   long t=l.getTime();long delta=t-p.getLong("fix",0);if(delta>=0&&delta<interval*800L)return;
   db.execSQL("INSERT OR IGNORE INTO q VALUES(?,?,?,?)",new Object[]{t,l.getLatitude(),l.getLongitude(),l.getAccuracy()});
   p.edit().putLong("fix",t).apply();count();if(p.getLong("sent",0)>System.currentTimeMillis()-120000)next=0;gps="已定位 ±"+Math.round(l.getAccuracy())+"米";sync();
  }catch(Exception e){fail("存储异常，已停");}
 }
 void greet(long now,boolean low){
  int hour=java.time.LocalTime.now().getHour();
  if(!p.getBoolean("talk",true)||hour<8||hour>=23)return;
  String key=low?"low":"hello";
  if(now-p.getLong(key,0)<(low?7200000L:14400000L))return;
  String line=low?"主人，电量低了，我已放慢定位频率，记得充电。":hour<12?"主人，早上好。今天想去哪儿走走？":hour<18?"主人，忙了一阵了，要不要停下来喝口水？":"主人，今天过得怎么样？有件小事想记下来吗？";
  n.notify(72,new Notification.Builder(this,"hello").setContentTitle("大肥鱼").setSmallIcon(android.R.drawable.ic_dialog_info).setContentText(line).setContentIntent(note().contentIntent).setVisibility(Notification.VISIBILITY_PRIVATE).build());
  p.edit().putLong(key,now).apply();
 }
 Runnable loop=new Runnable(){public void run(){
  if(!active)return;
  if(!p.getBoolean("on",false)||!Restore.allowed(Tracker.this)){fail("已停止，请检查通知和精确定位");return;}
  try{
   int seconds=Continuity.interval(battery(Tracker.this));boolean low=seconds==90;
   if(!lm.isLocationEnabled()){gps="系统定位已关闭";lm.removeUpdates(Tracker.this);interval=0;}
   else if(interval!=seconds){
    lm.removeUpdates(Tracker.this);interval=seconds;gps="等待有效位置";
    for(String src:new String[]{"gps","network"})if(lm.hasProvider(src))lm.requestLocationUpdates(src,seconds*1000L,0,Tracker.this);
   }
   greet(System.currentTimeMillis(),low);sync();n.notify(71,note());h.postDelayed(this,10000);
  }catch(Exception e){fail("请检查定位权限和手机存储");}
 }};
 void sync(){
  if(busy||!active||!p.getBoolean("on",false))return;
  String net=network(this);
  if(net.equals("离线")){p.edit().putString("msg","离线缓存中").apply();next=0;return;}
  if(SystemClock.elapsedRealtime()<next)return;
  busy=true;
  worker.execute(()->{
   long floor=0;boolean ok=false,paused=false;
   try{
    JSONArray list=new JSONArray();
    try(Cursor c=db.rawQuery("SELECT * FROM q ORDER BY t DESC LIMIT 80",null)){
     while(c.moveToNext()){
      floor=c.getLong(0);
      list.put(new JSONObject().put("t",floor).put("lat",c.getDouble(1)).put("lon",c.getDouble(2)).put("acc",c.getDouble(3)));
     }
    }
    String key=java.util.UUID.randomUUID().toString();
    JSONObject data=new JSONObject().put("batch",key).put("points",list).put("net",net).put("battery",battery(this)).put("gps",lm.isLocationEnabled());
    HttpsURLConnection u=(HttpsURLConnection)new URL(p.getString("url","")).openConnection();conn=u;
    u.setInstanceFollowRedirects(false);u.setConnectTimeout(6000);u.setReadTimeout(10000);u.setDoOutput(true);u.setRequestProperty("Content-Type","application/json");
    if(!active||!p.getBoolean("on",false)||!Restore.allowed(this))return;
    try(java.io.OutputStream o=u.getOutputStream()){o.write(data.toString().getBytes("UTF-8"));}
    paused=u.getResponseCode()==409;
    if(u.getResponseCode()==200)try(java.io.BufferedReader in=new java.io.BufferedReader(new java.io.InputStreamReader(u.getInputStream()))){
     ok=key.equals(new JSONObject(in.readLine()).getString("ack"));
    }
    if(ok&&active&&floor>0){
     String[] times=new String[list.length()];
     for(int j=0;j<times.length;j++)times[j]=String.valueOf(list.getJSONObject(j).getLong("t"));
     db.delete("q","t IN ("+String.join(",",java.util.Collections.nCopies(times.length,"?"))+")",times);
    }
   }catch(Exception ignored){ok=false;}
   finally{
    if(conn!=null)conn.disconnect();conn=null;
    final boolean success=ok,halt=paused;
    h.post(()->{
     busy=false;if(!active)return;
     if(halt){fail("电脑已暂停，请检查两端设置");return;}
     long remain=count();
     if(success)p.edit().putLong("sent",System.currentTimeMillis()).putString("msg",remain>0?"补传中":"已同步").apply();
     else p.edit().putString("msg","电脑未确认，等待重试").apply();
     next=SystemClock.elapsedRealtime()+Continuity.retry(success,remain,interval);
     if(success&&remain>0)h.postDelayed(this::sync,300);
    });
   }
  });
 }
 public void onDestroy(){
  active=live=false;h.removeCallbacksAndMessages(null);
  if(cm!=null)try{cm.unregisterNetworkCallback(changes);}catch(RuntimeException ignored){}
  if(lm!=null)lm.removeUpdates(this);
  if(conn!=null)conn.disconnect();
  worker.execute(()->{if(db!=null)db.close();});worker.shutdown();super.onDestroy();
 }
}
