package local.dfy.space;
import android.app.*;
import android.app.usage.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import android.database.Cursor;
import android.graphics.*;
import android.hardware.display.*;
import android.media.*;
import android.media.projection.*;
import android.net.Uri;
import android.provider.MediaStore;
import android.speech.tts.*;
import android.util.*;
import android.view.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;
public class Buddy extends Service {
 static volatile boolean running;
 static volatile String status="开启后在这里查看状态";
 volatile boolean ended,ready;
 final Handler main=new Handler(Looper.getMainLooper());
 HandlerThread frameThread;
 Handler frames;
 SharedPreferences prefs;
 NotificationManager nm;
 MediaProjection projection;
 VirtualDisplay vd;
 ImageReader reader;
 int width,height,density;
 TextToSpeech speech;
 volatile HttpURLConnection active;
 final ScheduledExecutorService work=Executors.newSingleThreadScheduledExecutor();
 volatile Bitmap recent;
 volatile long captured,requested;
 int step;
 long last,lastUsage;
 String previous="";
 public IBinder onBind(Intent i){return null;}
 static JSONObject call(String link,JSONObject data)throws Exception{return post(link,data,null);}
 static JSONObject post(String link,JSONObject data,Buddy owner)throws Exception{
  String[] parts=link.split("#");
  HttpURLConnection h=(HttpURLConnection)new URL(parts[0]).openConnection();
  if(owner!=null)owner.active=h;
  try{
   if(owner!=null&&owner.ended)throw new IOException();
   h.setConnectTimeout(9000);h.setReadTimeout(55000);h.setInstanceFollowRedirects(false);
   h.setDoOutput(true);h.setRequestMethod("POST");h.setRequestProperty("Content-Type","application/json");h.setRequestProperty("Authorization","Bearer "+parts[1]);
   byte[] body=data.toString().getBytes("UTF-8");h.setFixedLengthStreamingMode(body.length);
   try(OutputStream out=h.getOutputStream()){out.write(body);}
   if(h.getResponseCode()!=200)throw new IOException();
   try(InputStream in=h.getInputStream();ByteArrayOutputStream b=new ByteArrayOutputStream()){
    byte[] buf=new byte[1024];int n;while((n=in.read(buf))!=-1){if(b.size()+n>8192)throw new IOException();b.write(buf,0,n);}
    return new JSONObject(b.toString("UTF-8"));
   }
  }finally{h.disconnect();if(owner!=null)owner.active=null;}
 }
 PendingIntent home(){return PendingIntent.getActivity(this,0,new Intent(this,Home.class),PendingIntent.FLAG_IMMUTABLE);}
 Notification base(boolean screen){
  PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,Buddy.class).setAction("end"),PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,"active").setSmallIcon(android.R.drawable.ic_menu_view).setOngoing(true).setContentIntent(home())
   .setContentTitle(screen?"大肥鱼 · 屏幕共享中":"大肥鱼 · 陪伴中").setContentText("正在按设置采样并发往配对电脑 · 点此管理").addAction(new Notification.Action.Builder(null,"停止陪伴",stop).build()).build();
 }
 public int onStartCommand(Intent intent,int flags,int id){
  if(intent==null||"end".equals(intent.getAction())){stopSelf();return START_NOT_STICKY;}
  if(running)return START_NOT_STICKY;
  prefs=getSharedPreferences("settings",0);
  nm=getSystemService(NotificationManager.class);
  nm.createNotificationChannel(new NotificationChannel("active","陪伴运行状态",NotificationManager.IMPORTANCE_LOW));
  nm.createNotificationChannel(new NotificationChannel("notes","主动说话",NotificationManager.IMPORTANCE_DEFAULT));
  Intent token=intent.getParcelableExtra("projection",Intent.class);
  try{
   int kind=token!=null?ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION:(Build.VERSION.SDK_INT>=34?ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE:0);
   startForeground(23,base(token!=null),kind);
   if(token!=null)startCapture(token);
   running=true;status="等待首次采样";
   if(prefs.getBoolean("speech",false))voice();
   health.scheduleWithFixedDelay(this::checkHealth,12,90,TimeUnit.SECONDS);
   work.scheduleWithFixedDelay(()->{try{tick();}catch(Exception e){if(!ended)status="连接或采样失败，请检查权限、配对地址与电脑服务";}},7,45,TimeUnit.SECONDS);
  }catch(Exception e){status="未能启动，请重新授权并检查系统限制";stopSelf();}
  return START_NOT_STICKY;
 }
 void voice(){
  speech=new TextToSpeech(this,code->main.post(()->{
   if(code!=TextToSpeech.SUCCESS||ended||speech==null)return;
   Set<Voice> voices=speech.getVoices();if(voices==null)return;
   for(Voice v:voices)if(!v.isNetworkConnectionRequired()&&"zh".equals(v.getLocale().getLanguage())&&(v.getFeatures()==null||!v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED))){
    ready=speech.setVoice(v)==TextToSpeech.SUCCESS;break;
   }
  }));
 }
 void startCapture(Intent token){
  frameThread=new HandlerThread("dfyFrame");frameThread.start();frames=new Handler(frameThread.getLooper());
  projection=getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,token);
  projection.registerCallback(new MediaProjection.Callback(){
   public void onStop(){if(!ended){status="系统已停止共享";stopSelf();}}
   public void onCapturedContentResize(int w,int h){if(!ended&&vd!=null&&w>0&&h>0)try{surface(w,h);}catch(Exception e){stopSelf();}}
  },main);
  Rect r=getSystemService(WindowManager.class).getMaximumWindowMetrics().getBounds();
  density=getResources().getDisplayMetrics().densityDpi;
  surface(r.width(),r.height());
  vd=projection.createVirtualDisplay("DFY-Visible",width,height,density,DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,main);
  if(vd==null)throw new IllegalStateException();
 }
 void surface(int w,int h){
  float k=Math.min(1f,640f/Math.max(w,h));int x=Math.max(2,Math.round(w*k)),y=Math.max(2,Math.round(h*k));
  if(reader!=null&&x==width&&y==height)return;
  width=x;height=y;
  ImageReader old=reader;reader=ImageReader.newInstance(x,y,PixelFormat.RGBA_8888,3);
  reader.setOnImageAvailableListener(r->{
   try(Image img=r.acquireLatestImage()){
    long now=SystemClock.elapsedRealtime();
    if(ended||img==null||requested==0||requested<now||now-captured<700||!available())return;
    Image.Plane plane=img.getPlanes()[0];int stride=plane.getRowStride()/plane.getPixelStride();
    Bitmap raw=Bitmap.createBitmap(stride,img.getHeight(),Bitmap.Config.ARGB_8888);
    raw.copyPixelsFromBuffer(plane.getBuffer());Bitmap b=Bitmap.createBitmap(raw,0,0,img.getWidth(),img.getHeight());
    recent=b;captured=now;requested=0;
   }catch(Exception ignored){}
  },frames);
  if(vd!=null){vd.resize(width,height,density);vd.setSurface(reader.getSurface());}
  if(old!=null)old.close();
 }
 boolean available(){
  int h=Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
  return !ended&&h>=8&&h<23&&getSystemService(PowerManager.class).isInteractive()&&!getSystemService(KeyguardManager.class).isDeviceLocked();
 }
 Bitmap gallery(){
  ContentResolver r=getContentResolver();
  ArrayList<Uri> choices=new ArrayList<>();
  long total=0;
  for(Uri u:new Uri[]{MediaStore.Images.Media.EXTERNAL_CONTENT_URI,MediaStore.Video.Media.EXTERNAL_CONTENT_URI}){
   try(Cursor c=r.query(u,new String[]{"_id"},"is_pending=0 AND is_trashed=0",null,null)){
    if(c!=null&&c.getCount()>0){
     int count=c.getCount();total+=count;
     if(ThreadLocalRandom.current().nextLong(total)<count&&c.moveToPosition(ThreadLocalRandom.current().nextInt(count))){
      choices.add(0,ContentUris.withAppendedId(u,c.getLong(0)));
     }
    }
   }catch(Exception ignored){}
  }
  for(Uri u:choices)try{return r.loadThumbnail(u,new Size(520,520),null);}catch(Exception ignored){}
  return null;
 }
 JSONObject habits()throws Exception{
  if(!Home.canUsage(this))return null;
  long now=System.currentTimeMillis(),max=0;String name="";
  for(UsageStats s:getSystemService(UsageStatsManager.class).queryAndAggregateUsageStats(now-86400000L,now).values()){
   if(s.getPackageName().equals(getPackageName())||s.getLastTimeUsed()<now-86400000L)continue;
   if(s.getTotalTimeInForeground()>max){max=s.getTotalTimeInForeground();name=s.getPackageName();}
  }
  if(max<60000)return null;
  String category="其他";
  try{switch(getPackageManager().getApplicationInfo(name,0).category){
   case ApplicationInfo.CATEGORY_GAME:category="游戏";break;
   case ApplicationInfo.CATEGORY_AUDIO:category="音乐";break;
   case ApplicationInfo.CATEGORY_VIDEO:category="视频";break;
   case ApplicationInfo.CATEGORY_SOCIAL:category="社交";break;
   case ApplicationInfo.CATEGORY_NEWS:category="阅读";break;
  }}catch(Exception ignored){}
  if(name.equals("com.ss.android.ugc.aweme")||name.equals("tv.danmaku.bili"))category="视频";
  long day=java.time.LocalDate.now().toEpochDay();
  int hits=1;SharedPreferences.Editor ed=prefs.edit();
  for(String key:prefs.getAll().keySet())if(key.startsWith("day.")){
   long age=day-Long.parseLong(key.substring(4));
   if(age>6||age<0)ed.remove(key);
   else if(age>0&&category.equals(prefs.getString(key,"")))hits++;
  }
  ed.putString("day."+day,category).apply();
  return new JSONObject().put("kind","usage").put("category",category).put("days",hits).put("minutes",Math.min(1440,max/60000));
 }
 final ScheduledExecutorService health=Executors.newSingleThreadScheduledExecutor();
 int failures;boolean low=false;
 void alert(int n,String text){
  if(ended)return;
  nm.notify(n,new Notification.Builder(this,"notes").setContentTitle("大肥鱼 · 设备提醒").setContentText(text).setSmallIcon(android.R.drawable.ic_dialog_info).setVisibility(Notification.VISIBILITY_SECRET).setContentIntent(home()).build());
 }
 void checkHealth(){
  if(ended)return;
  try{
   if(prefs.getBoolean("power",false)){
    BatteryManager b=getSystemService(BatteryManager.class);int percent=b.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
    if(b.isCharging()||percent>25)low=false;
    if(!low&&!b.isCharging()&&percent>=0&&percent<=20){low=true;alert(25,"手机电量不足，请留意充电。");}
   }
  }catch(Exception ignored){}
  if(!prefs.getBoolean("linkAlarm",false)){failures=0;return;}
  try{
   call(prefs.getString("link",""),new JSONObject().put("kind","health"));
   if(failures>=3)alert(26,"手机和电脑的连接已恢复。");
   failures=0;
  }catch(Exception e){
   if(++failures==3)alert(26,"连续三次无法连接电脑，请检查两端网络和服务。");
  }
 }
 void tick()throws Exception{
  if(!nm.areNotificationsEnabled()||nm.getNotificationChannel("active").getImportance()==NotificationManager.IMPORTANCE_NONE){stopSelf();return;}
  if(!available()){status="锁屏、息屏或夜间，暂不采样";return;}
  if(last>0&&SystemClock.elapsedRealtime()-last<300000){status="刚聊过一会儿，暂时保持安静";return;}
  ArrayList<String> modes=new ArrayList<>();
  if(projection!=null)modes.add("screen");
  if(prefs.getBoolean("album",false))modes.add("album");
  if(projection!=null)modes.add("screen");
  if(prefs.getBoolean("usage",false))modes.add("usage");
  if(modes.isEmpty()){stopSelf();return;}
  String source=modes.get(step++%modes.size());
  if(source.equals("usage")&&lastUsage>0&&SystemClock.elapsedRealtime()-lastUsage<3600000L){status="近期已看过应用统计，稍后再聊";return;}
  JSONObject req;
  if(source.equals("usage")){req=habits();if(req==null){status="暂无可用的应用统计";return;}}
  else{
   Bitmap b;
   if(source.equals("screen")){
    recent=null;requested=SystemClock.elapsedRealtime()+3500;
    for(int i=0;i<35&&!ended&&recent==null;i++)Thread.sleep(100);
    b=recent;recent=null;requested=0;
   }else b=gallery();
   if(b==null){status="没有新画面或可读媒体，稍后再试";return;}
   Bitmap sample=Bitmap.createScaledBitmap(b,12,12,true);int bright=0;
   for(int i=0;i<12;i++)for(int j=0;j<12;j++)if((sample.getPixel(i,j)&0xffffff)>0x111111)bright++;
   if(bright<6){status="画面不可见，本次跳过";return;}
   ByteArrayOutputStream buf=new ByteArrayOutputStream();b.compress(Bitmap.CompressFormat.JPEG,72,buf);
   req=new JSONObject().put("kind",source).put("image",android.util.Base64.encodeToString(buf.toByteArray(),android.util.Base64.NO_WRAP));
  }
  if(!available()||(!source.equals("screen")&&!prefs.getBoolean(source,false)))return;
  status="已取样，等待电脑分析";
  JSONObject res=post(prefs.getString("link",""),req,this);
  if(!available()||(!source.equals("screen")&&!prefs.getBoolean(source,false)))return;
  status=res.optString("status","已连接");String line=res.optString("say","");
  if(line.length()<2||line.length()>85||line.equals(previous))return;
  last=SystemClock.elapsedRealtime();if(source.equals("usage"))lastUsage=last;previous=line;
  main.post(()->{
   if(!available())return;
   nm.notify(24,new Notification.Builder(this,"notes").setContentTitle("大肥鱼").setSmallIcon(android.R.drawable.ic_dialog_info).setContentText(line).setStyle(new Notification.BigTextStyle().bigText(line)).setVisibility(Notification.VISIBILITY_SECRET).setContentIntent(home()).build());
   if(prefs.getBoolean("speech",false)){
    if(speech==null)voice();
    if(ready&&speech!=null&&getSystemService(AudioManager.class).getRingerMode()==AudioManager.RINGER_MODE_NORMAL&&nm.getCurrentInterruptionFilter()==NotificationManager.INTERRUPTION_FILTER_ALL)speech.speak(line,TextToSpeech.QUEUE_FLUSH,null,"dfy");
    else status="已通知，语音未就绪或系统静音";
   }
  });
 }
 public void onDestroy(){
  ended=true;running=false;status="陪伴已结束";work.shutdownNow();health.shutdownNow();
  HttpURLConnection h=active;if(h!=null)new Thread(h::disconnect).start();
  if(speech!=null){speech.stop();speech.shutdown();}
  if(vd!=null)vd.release();if(reader!=null)reader.close();if(projection!=null)projection.stop();if(frameThread!=null)frameThread.quitSafely();recent=null;
  super.onDestroy();
 }
}
