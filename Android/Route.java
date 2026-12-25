package local.dfy.space;
import android.app.*;
import android.os.*;
import android.content.*;
import android.net.*;
import android.provider.Settings;
import android.widget.*;
import android.graphics.Color;
import static android.Manifest.permission.*;
public class Route extends Activity{
 SharedPreferences p; LinearLayout box; TextView state; EditText dest; Handler h=new Handler(Looper.getMainLooper());
 void add(TextView v,String s){v.setText(s);v.setPadding(26,28,26,28);v.setTextSize(16);v.setTextColor(Color.rgb(32,54,98));box.addView(v);}
 void btn(String s,Runnable r){Button b=new Button(this);add(b,s);b.setOnClickListener(v->r.run());}
 void say(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 String time(String k){long t=p.getLong(k,0);return t==0?"暂无":new java.text.SimpleDateFormat("MM-dd HH:mm:ss",java.util.Locale.CHINA).format(t);}
 public void onCreate(Bundle b){
  super.onCreate(b);p=Restore.prefs(this);getWindow().addFlags(8192);
  ScrollView sc=new ScrollView(this);box=new LinearLayout(this);box.setOrientation(1);sc.addView(box);setContentView(sc);
  box.setPadding(30,34,30,56);box.setBackgroundColor(0xffeef5ff);
  TextView title=new TextView(this);add(title,"大肥鱼   /   全天候共享");title.setTextSize(24);
  state=new TextView(this);add(state,"");state.setBackgroundColor(Color.WHITE);
  btn("停止定位与上传 · 保留待同步记录",()->new Restore().onReceive(this,new Intent("stop")));
  add(new TextView(this),"首次确认后持续运行，无到期时间。只连接自己的电脑。开启后，即使锁屏也将持续记录精确位置，向下方电脑同步坐标、精度、时间、电量和网络类型。断网保存在本机，重连后补发。关闭定位不会关闭陪伴。");
  dest=new EditText(this);add(dest,p.getString("url",""));dest.setHint("粘贴回家守护第一个码的 HTTPS 地址");dest.setInputType(129);
  btn("① 申请精确定位和通知",()->requestPermissions(new String[]{ACCESS_COARSE_LOCATION,ACCESS_FINE_LOCATION,POST_NOTIFICATIONS},44));
  btn("② 系统设置 · 定位 → 始终允许",()->startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getPackageName()))));
  Switch sw=new Switch(this);add(sw,"开机尝试恢复已开启的定位（需始终允许）");sw.setChecked(p.getBoolean("boot",true));sw.setOnCheckedChangeListener((v,x)->p.edit().putBoolean("boot",x).apply());
  Switch talk=new Switch(this);add(talk,"白天主动问候与低电量提示");talk.setChecked(p.getBoolean("talk",true));talk.setOnCheckedChangeListener((v,x)->p.edit().putBoolean("talk",x).apply());
  btn("③ 开启或恢复持续共享",()->{
   String url=dest.getText().toString().trim();
   if(!url.matches("https://[A-Za-z0-9.-]+[.]ts[.]net:8444/gps/[a-f0-9]{48}")){say("请核对第一个码的完整地址");return;}
   if(!p.getString("url",url).equals(url)){say("请先停止并清除旧配对，避免旧记录发给另一台电脑");return;}
   if(!Restore.allowed(this)){say("请开启精确定位和定位通知");return;}
   new AlertDialog.Builder(this).setMessage("持续共享给 "+Uri.parse(url).getHost()+"？不设到期时间。仅限自己的电脑，通知栏可停止。").setPositiveButton("确认共享",(d,w)->{
    p.edit().putString("url",url).putBoolean("on",true).commit();
    try{startForegroundService(new Intent(this,Tracker.class));}catch(Exception e){p.edit().putBoolean("on",false).apply();say("系统未允许启动");}
   }).setNegativeButton("取消",null).show();
  });
  btn("删除手机待传记录并解除定位配对",()->{
   if(p.getBoolean("on",false)||Tracker.live){say("请先停止定位");return;}
   new AlertDialog.Builder(this).setMessage("未同步的记录将永久删除。电脑历史需要在电脑单独清除。").setPositiveButton("确认清除",(d,w)->{deleteDatabase("journey");p.edit().clear().commit();recreate();}).setNegativeButton("取消",null).show();
  });
 }
 Runnable status=new Runnable(){public void run(){
  state.setText((Tracker.live?"持续共享中 · 不限时":p.getBoolean("on",false)?"未运行 · 请恢复":"未开启")+"   ·   "+Tracker.network(Route.this)+"   ·   "+Tracker.battery(Route.this)+"%\n定位  "+time("fix")+"\n联系电脑  "+time("sent")+"\n待传 "+p.getLong("count",0)+" 条   "+p.getString("msg","")+"\n系统定位 "+(getSystemService(android.location.LocationManager.class).isLocationEnabled()?"已开":"已关 · 暂无新位置")+" · 开机恢复 "+(p.getBoolean("boot",true)?"已选":"关闭")+"\n后台定位权限 "+(checkSelfPermission(ACCESS_BACKGROUND_LOCATION)==0?"已授予":"未授予")+"\n"+java.util.Objects.toString(Uri.parse(p.getString("url","")).getHost(),"尚未配对"));
  h.postDelayed(this,1500);
 }};
 protected void onResume(){super.onResume();h.post(status);}
 protected void onPause(){h.removeCallbacks(status);super.onPause();}
}
