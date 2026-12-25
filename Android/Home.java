package local.dfy.space;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import android.widget.*;
import android.view.*;
import android.graphics.*;
import android.graphics.drawable.*;
import android.media.projection.*;
import android.provider.Settings;
import android.text.InputType;
import android.net.Uri;
import static android.Manifest.permission.*;
public class Home extends Activity {
 LinearLayout root;
 SharedPreferences pref;
 EditText address;
 TextView state,rights;
 Switch album,usage,speech;
 Handler ui=new Handler(Looper.getMainLooper());
 int dp(int x){return Math.round(getResources().getDisplayMetrics().density*x);}
 int color(String hex){return Color.parseColor("#"+hex);}
 void put(View v,int top){
  LinearLayout.LayoutParams l=new LinearLayout.LayoutParams(-1,-2);l.topMargin=dp(top);root.addView(v,l);
 }
 void tint(View v,String c,String e){
  GradientDrawable d=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{color(c),color(e)});
  d.setCornerRadius(dp(17));v.setBackground(d);v.setPadding(dp(17),dp(14),dp(17),dp(14));
 }
 TextView text(String s,int size,String c,int margin){
  TextView v=new TextView(this);v.setText(s);v.setTextSize(size);v.setTextColor(color(c));v.setLineSpacing(dp(3),1);put(v,margin);return v;
 }
 Button button(String s,boolean main,Runnable r){
  Button v=new Button(this);v.setText(s);v.setTextSize(15);v.setAllCaps(false);v.setTextColor(color(main?"FFFFFF":"4246A5"));v.setOnClickListener(a->r.run());tint(v,main?"4651CA":"E4E9FF",main?"675BD3":"ECE9FF");put(v,10);return v;
 }
 Switch toggle(String label,String id){
  Switch v=new Switch(this);v.setText(label);v.setTextSize(15);v.setTextColor(color("1C2B4D"));v.setChecked(pref.getBoolean(id,false));
  v.setOnCheckedChangeListener((b,x)->pref.edit().putBoolean(id,x).apply());tint(v,"FFFFFF","FFFFFF");put(v,10);return v;
 }
 void note(String s){Toast.makeText(this,s,Toast.LENGTH_LONG).show();}
 boolean has(String p){return checkSelfPermission(p)==PackageManager.PERMISSION_GRANTED;}
 static boolean canUsage(Context c){
  return c.getSystemService(AppOpsManager.class).unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,android.os.Process.myUid(),c.getPackageName())==AppOpsManager.MODE_ALLOWED;
 }
 boolean pics(){return has(READ_MEDIA_IMAGES)||has(READ_MEDIA_VIDEO)||(Build.VERSION.SDK_INT>=34&&has(READ_MEDIA_VISUAL_USER_SELECTED));}
 String link(){return pref.getString("link","");}
 void start(boolean screen){
  if(Buddy.running){note("请先结束上一轮陪伴");return;}
  if(link().isEmpty()){note("请先粘贴并保存电脑配对地址");return;}
  if(!has(POST_NOTIFICATIONS)){requestPermissions(new String[]{POST_NOTIFICATIONS},1);note("允许通知后再点一次开始");return;}
  if(!getSystemService(NotificationManager.class).areNotificationsEnabled()){note("请在系统设置中打开通知");return;}
  if(album.isChecked()&&!pics()){note("请先授权相册，或关闭相册开关");return;}
  if(usage.isChecked()&&!canUsage(this)){note("请先开启使用情况访问权限，或关闭对应开关");return;}
  if(screen)startActivityForResult(getSystemService(MediaProjectionManager.class).createScreenCaptureIntent(),22);
  else if(album.isChecked()||usage.isChecked())launch(null);
  else note("请先开启相册或应用习惯，或者选择共享屏幕");
 }
 void launch(Intent data){
  Intent s=new Intent(this,Buddy.class);if(data!=null)s.putExtra("projection",data);
  try{startForegroundService(s);}catch(Exception e){note("启动失败，请检查前台服务权限");}
 }
 protected void onActivityResult(int request,int code,Intent data){
  super.onActivityResult(request,code,data);
  if(request==22&&code==RESULT_OK&&data!=null)launch(data);
 }
 public void onCreate(Bundle b){
  super.onCreate(b);
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
  pref=getSharedPreferences("settings",0);
  ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(color("F3F5FC"));root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);root.setPadding(dp(18),dp(14),dp(18),dp(32));scroll.addView(root);
  scroll.setOnApplyWindowInsetsListener((v,in)->{Insets x=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout());v.setPadding(x.left,x.top,x.right,x.bottom);return in;});
  setContentView(scroll);
  text("大肥鱼    /    共生空间 3.3",23,"182755",8).setTypeface(Typeface.DEFAULT_BOLD);
  button("定位共享   ·   设置、查看或停止",true,()->startActivity(new Intent(this,Route.class)));
  state=text("",16,"FFFFFF",15);tint(state,"192953","5759BF");
  button("结束陪伴（定位另行停止）",false,()->{stopService(new Intent(this,Buddy.class));});
  text("共生空间位于电脑。使用手机相机扫电脑端“手机配对”二维码，在浏览器收藏专属页面即可。",13,"566487",8);
  text("01   连接自己的电脑",17,"263462",21);
  text("在手机报平安页复制配对地址。仅使用自己电脑生成的地址，勿转发。",13,"566487",4);
  address=new EditText(this);address.setInputType(InputType.TYPE_CLASS_TEXT|InputType.TYPE_TEXT_VARIATION_PASSWORD);address.setHint("粘贴专用配对地址");address.setSingleLine();address.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);address.setSaveEnabled(false);tint(address,"FFFFFF","FFFFFF");put(address,10);
  button("保存地址并测试连接",false,()->{
   if(Buddy.running){note("请先结束陪伴");return;}
   String url=address.getText().toString().trim();if(url.isEmpty())url=link();
   if(!url.matches("https://[a-zA-Z0-9.-]+\\.ts\\.net:8444/companion#[0-9a-f]{48}")){note("需要手机陪伴专用配对地址");return;}
   final String target=url;
   new AlertDialog.Builder(this).setTitle("确认这是你的电脑").setMessage(Uri.parse(url).getHost()+"\n开始后，所选内容的缩略图和应用类别统计将发往这台电脑。").setNegativeButton("返回",null).setPositiveButton("确认", (d,w)->{
    pref.edit().putString("link",target).apply();address.setText("");
    new Thread(()->{try{Buddy.call(target,new org.json.JSONObject().put("kind","ping"));runOnUiThread(()->note("配对连接成功，模型将在采样时验证"));}catch(Exception e){runOnUiThread(()->note("连接失败，请检查两端 Tailscale 和电脑服务"));}}).start();
   }).show();
  });
  text("02   选择陪伴内容",17,"263462",20);
  rights=text("",13,"53628C",5);
  button("选择系统允许的照片和视频",false,()->requestPermissions(Build.VERSION.SDK_INT>=34?new String[]{READ_MEDIA_IMAGES,READ_MEDIA_VIDEO,READ_MEDIA_VISUAL_USER_SELECTED}:new String[]{READ_MEDIA_IMAGES,READ_MEDIA_VIDEO},2));
  button("打开应用使用情况授权",false,()->{try{startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));}catch(Exception e){note("请在系统设置里搜索使用情况访问权限");}});
  album=toggle("主动看相册 · 随机照片或视频封面","album");
  usage=toggle("了解习惯 · 近 24 小时应用概况","usage");
  speech=toggle("通知外再朗读 · 需离线中文语音","speech");
  toggle("手机低电量提醒 · 本机处理","power");
  toggle("电脑连接中断提醒 · 陪伴期间","linkAlarm");
  text("相册可能抽到私人图片。手机保留近七天的常用类别，向电脑发送类别、天数与估计时长，不发包名。敏感内容可能识别不准，建议只共享当前应用。关闭开关不会撤回已发出的内容。",13,"54638B",8);
  text("03   开启主动陪伴",17,"263462",20);
  text("屏幕按间隔抽帧，画面会传到配对电脑。通知无需逐条确认。23:00 至次日 08:00 暂停分析和发言。",13,"556387",6);
  button("开始陪伴 · 含屏幕共享",true,()->start(true));
  button("只用相册和应用习惯",false,()->start(false));
  text("04   局域网唤醒",17,"263462",20);
  text("填写自己电脑已开启网络唤醒的有线网卡 MAC 地址。手机与电脑需在同一局域网，跨网需使用常开中继。",13,"54638B",6);
  EditText mac=new EditText(this);mac.setHint("有线网卡 MAC 地址");mac.setText(pref.getString("mac",""));mac.setSingleLine();tint(mac,"FFFFFF","FFFFFF");put(mac,10);
  button("发送唤醒包",false,()->{
   String addr=mac.getText().toString().replace("-","").replace(":","").trim();
   if(!addr.matches("[a-fA-F0-9]{12}")){note("请检查 MAC 地址");return;}
   pref.edit().putString("mac",addr).apply();
   new Thread(()->{
    try(java.net.DatagramSocket sock=new java.net.DatagramSocket()){
     byte[] bytes=new byte[102];java.util.Arrays.fill(bytes,0,6,(byte)255);
     for(int i=0;i<96;i++)bytes[6+i]=(byte)Integer.parseInt(addr.substring(i%6*2,i%6*2+2),16);
     sock.setBroadcast(true);sock.send(new java.net.DatagramPacket(bytes,bytes.length,java.net.InetAddress.getByName("255.255.255.255"),9));
     runOnUiThread(()->note("已发出请求，请检查电脑是否上线"));
    }catch(Exception e){runOnUiThread(()->note("发送失败，请检查家庭 Wi-Fi"));}
   }).start();
  });
  button("清除陪伴配对（不影响定位）",false,()->{stopService(new Intent(this,Buddy.class));pref.edit().clear().apply();address.setText("");recreate();});
  text("关闭陪伴不会撤销系统权限。如需彻底撤销，请到系统设置操作。",12,"677495",12);
 }
 Runnable status=new Runnable(){public void run(){
  state.setText((Buddy.running?"●  陪伴中":"○  已停止")+"    /    "+(link().isEmpty()?"未配对":"已保存地址")+"\n"+Buddy.status);
  rights.setText("相册 · "+(has(READ_MEDIA_IMAGES)&&has(READ_MEDIA_VIDEO)?"全部可见媒体":pics()?"部分":"未授权")+"     使用情况 · "+(canUsage(Home.this)?"已授权":"未授权"));
  ui.postDelayed(this,1200);
 }};
 protected void onResume(){super.onResume();ui.post(status);}
 protected void onPause(){ui.removeCallbacks(status);super.onPause();}
}
