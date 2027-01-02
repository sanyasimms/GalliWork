import json, urllib.request
B="http://127.0.0.1:8000/api/v1"
def call(m,p,b=None,t=None):
    r=urllib.request.Request(B+p,method=m,data=json.dumps(b).encode() if b else None,headers={"Content-Type":"application/json",**({"Authorization":f"Bearer {t}"} if t else {})})
    try:
        with urllib.request.urlopen(r) as x: return x.status,json.loads(x.read() or b"null")
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b"{}")
s,l=call("POST","/auth/login",{"identifier":"+917777700001","password":"custpass1"}); ct=l["access_token"]
s,l=call("POST","/auth/login",{"identifier":"+919888800001","password":"workerpass1"}); wt=l["access_token"]
s,n=call("GET","/notifications",t=ct); print("cust notifs",s,"unread",n.get("unread_count"),"items",len(n.get("items",[])))
s,n2=call("GET","/notifications/unread-count",t=ct); print("unread-count",s,n2)
s,cv=call("GET","/conversations",t=ct); print("cust convos",s,len(cv))
s,cw=call("GET","/conversations",t=wt); print("work convos",s,len(cw))
cid=cv[0]["id"]
s,msg=call("GET",f"/conversations/{cid}/messages",t=ct); print("msgs",s,len(msg.get("items",msg if isinstance(msg,list) else [])))
s,r=call("POST",f"/conversations/{cid}/messages",{"content":"Hi, is the booking confirmed?"},ct); print("send",s)
s,wn=call("GET","/notifications",t=wt); print("worker notifs after msg",wn.get("unread_count"))
s,r2=call("POST",f"/conversations/{cid}/messages",{"content":"Yes, see you soon!"},wt); print("worker reply",s)
s,m2=call("GET",f"/conversations/{cid}/messages",t=ct); items=m2.get("items",m2 if isinstance(m2,list) else []); print("cust sees",len(items),"msgs")
s,uc=call("GET","/conversations/unread-count",t=ct); print("cust unread",uc)
s,rd=call("PATCH",f"/conversations/{cid}/read",t=ct); print("markread",s)
