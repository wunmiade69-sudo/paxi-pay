package com.paxi.pay;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class MainActivity extends Activity {
 private WebView web;
 private ValueCallback<Uri[]> chooser;
 private byte[] pendingReceipt;
 private static final int PICK_FILE=10, SAVE_RECEIPT=11;
 private static final String ORIGIN="https://localhost";

 @Override public void onCreate(Bundle state) {
  super.onCreate(state);
  getWindow().setFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE,android.view.WindowManager.LayoutParams.FLAG_SECURE);
  LinearLayout root=new LinearLayout(this);root.setOrientation(LinearLayout.VERTICAL);
  if(android.os.Build.VERSION.SDK_INT>=30)root.setOnApplyWindowInsetsListener((view,insets)->{
   android.graphics.Insets bars=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.ime());
   view.setPadding(bars.left,bars.top,bars.right,bars.bottom);return insets;
  });else root.setFitsSystemWindows(true);
  root.setBackgroundColor(android.graphics.Color.rgb(245,247,251));
  web=new WebView(this);root.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(root);
  web.setBackgroundColor(android.graphics.Color.rgb(245,247,251));
  web.setOverScrollMode(android.view.View.OVER_SCROLL_IF_CONTENT_SCROLLS);
  web.setVerticalScrollBarEnabled(true);
  web.setHorizontalScrollBarEnabled(false);
  web.setNestedScrollingEnabled(true);
  root.requestApplyInsets();
  WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);
  settings.setUseWideViewPort(true);settings.setLoadWithOverviewMode(true);
  settings.setAllowFileAccess(false);settings.setAllowContentAccess(true);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  settings.setJavaScriptCanOpenWindowsAutomatically(false);settings.setSupportMultipleWindows(false);
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0);
  WebViewAssetLoader loader=new WebViewAssetLoader.Builder().setDomain("localhost").addPathHandler("/",path->{
   String safe=path.isEmpty()?"index.html":path;
   if(safe.contains("..")||safe.contains("\\"))return empty(403);
   try {
    InputStream input;
    try{input=getAssets().open("public/"+safe);}catch(IOException missing){
     if(safe.substring(safe.lastIndexOf('/')+1).contains("."))return empty(404);
     safe="index.html";input=getAssets().open("public/index.html");
    }
    String mime=safe.endsWith(".js")?"application/javascript":safe.endsWith(".css")?"text/css":safe.endsWith(".html")?"text/html":safe.endsWith(".svg")?"image/svg+xml":safe.endsWith(".json")||safe.endsWith(".webmanifest")?"application/json":safe.endsWith(".wasm")?"application/wasm":MimeTypeMap.getSingleton().getMimeTypeFromExtension(safe.substring(safe.lastIndexOf('.')+1));
    WebResourceResponse response=new WebResourceResponse(mime==null?"application/octet-stream":mime,"UTF-8",input);
    Map<String,String> headers=new HashMap<>();headers.put("Cache-Control","no-store");headers.put("X-Content-Type-Options","nosniff");
    headers.put("Content-Security-Policy","default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com data:; img-src 'self' data: blob: https://www.gstatic.com https://*.supabase.co; connect-src 'self' https://*.supabase.co https://*.supabase.in wss://*.supabase.co wss://*.supabase.in; frame-src 'self'");
    response.setResponseHeaders(headers);return response;
   }catch(IOException error){return empty(404);}
  }).build();
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){return loader.shouldInterceptRequest(request.getUrl());}
   @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest request){
    Uri uri=request.getUrl();if("https".equals(uri.getScheme())&&"localhost".equals(uri.getHost())&&uri.getPort()==-1)return false;
    boolean checkout=Arrays.asList("checkout.flutterwave.com","payment.flutterwave.com").contains(uri.getHost());
    if(request.isForMainFrame()&&(request.hasGesture()||checkout)&&Arrays.asList("https","mailto","tel").contains(uri.getScheme()))openExternal(uri);
    return true;
   }
   @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){
    if(request.isForMainFrame())new AlertDialog.Builder(MainActivity.this).setTitle("Unable to open PAXI Pay").setMessage("Check your connection and try again.").setPositiveButton("Retry",(d,w)->web.loadUrl(ORIGIN+"/")).setNegativeButton("Close",null).show();
   }
  });
  web.setWebChromeClient(new WebChromeClient(){
   @Override public boolean onJsConfirm(WebView view,String url,String message,JsResult result){
    new AlertDialog.Builder(MainActivity.this).setTitle("PAXI Pay").setMessage(message).setNegativeButton("Cancel",(d,w)->result.cancel()).setPositiveButton("Confirm",(d,w)->result.confirm()).setOnCancelListener(d->result.cancel()).show();return true;
   }
   @Override public boolean onJsAlert(WebView view,String url,String message,JsResult result){
    new AlertDialog.Builder(MainActivity.this).setTitle("PAXI Pay").setMessage(message).setPositiveButton("OK",(d,w)->result.confirm()).setOnCancelListener(d->result.confirm()).show();return true;
   }
   @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> callback,FileChooserParams params){
    if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
    Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
    java.util.ArrayList<String> accepted=new java.util.ArrayList<>();
    for(String entry:params.getAcceptTypes())for(String mime:entry.split(",")){
     mime=mime.trim();if(Arrays.asList("image/*","image/jpeg","image/png","image/webp","application/pdf").contains(mime)&&!accepted.contains(mime))accepted.add(mime);
    }
    if(accepted.isEmpty()){accepted.add("image/*");accepted.add("application/pdf");}
    pick.putExtra(Intent.EXTRA_MIME_TYPES,accepted.toArray(new String[0]));
    pick.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,false);
    try{startActivityForResult(pick,PICK_FILE);}catch(Exception ex){chooser.onReceiveValue(null);chooser=null;}return true;
   }
  });
  if(WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)){
   WebViewCompat.addWebMessageListener(web,"PaxiReceipt",Collections.singleton(ORIGIN),(view,message,source,isMain,reply)->{
    if(!isMain||!ORIGIN.equals(source.toString())||pendingReceipt!=null)return;
    try{
     String raw=message.getData();if(raw==null||raw.length()>7100000)throw new IOException();
     JSONObject obj=new JSONObject(raw);
     if("share".equals(obj.optString("action"))){
      String text=obj.optString("text","");if(text.isEmpty()||text.length()>16000)throw new IOException();
      startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_SUBJECT,"PAXI transaction record").putExtra(Intent.EXTRA_TEXT,text),"Share receipt"));return;
     }
     String data=obj.getString("data");int comma=data.indexOf(',');
     if(comma<0||!data.substring(0,comma).matches("data:application/pdf(;[^,]*)?;base64"))throw new IOException();
     byte[] bytes=Base64.decode(data.substring(comma+1),Base64.DEFAULT);
     if(bytes.length<5||bytes.length>5*1024*1024||!new String(bytes,0,5,StandardCharsets.US_ASCII).equals("%PDF-"))throw new IOException();
     String name=obj.optString("name","PAXI-Receipt.pdf").replaceAll("[^A-Za-z0-9._-]","_");
     pendingReceipt=bytes;startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf").putExtra(Intent.EXTRA_TITLE,name),SAVE_RECEIPT);
    }catch(Exception ex){pendingReceipt=null;Toast.makeText(this,"Receipt could not be saved",Toast.LENGTH_LONG).show();}
   });
  }
  web.loadUrl(ORIGIN+"/");
 }
 private static WebResourceResponse empty(int status){return new WebResourceResponse("text/plain","UTF-8",status,status==403?"Forbidden":"Not Found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));}
 private void openExternal(Uri uri){try{startActivity(new Intent(Intent.ACTION_VIEW,uri));}catch(Exception ex){Toast.makeText(this,"No app is available to open this link",Toast.LENGTH_SHORT).show();}}
 @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);
  if(request==PICK_FILE&&chooser!=null){Uri uri=result==RESULT_OK&&data!=null?data.getData():null;chooser.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);chooser=null;}
  if(request==SAVE_RECEIPT){byte[] bytes=pendingReceipt;pendingReceipt=null;
   if(result==RESULT_OK&&data!=null&&data.getData()!=null&&bytes!=null){try(OutputStream stream=getContentResolver().openOutputStream(data.getData())){if(stream==null)throw new IOException();stream.write(bytes);Toast.makeText(this,"Receipt saved",Toast.LENGTH_SHORT).show();}catch(IOException ex){Toast.makeText(this,"Receipt could not be saved",Toast.LENGTH_LONG).show();}}
  }
 }
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 @Override protected void onPause(){super.onPause();if(web!=null)web.onPause();}
 @Override protected void onResume(){super.onResume();if(web!=null)web.onResume();}
 @Override protected void onDestroy(){if(chooser!=null)chooser.onReceiveValue(null);pendingReceipt=null;if(web!=null)web.destroy();super.onDestroy();}
}
