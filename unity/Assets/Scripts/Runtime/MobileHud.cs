using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

public class MobileHud : MonoBehaviour
{
    private MobileSurvivorController player;
    private RectTransform stick;
    private Vector2 stickOrigin;
    private int moveFinger = -1, lookFinger = -1;
    private Vector2 lookLast;

    public void Build()
    {
        player = Object.FindObjectOfType<MobileSurvivorController>();
        if (FindObjectOfType<EventSystem>() == null)
            new GameObject("EventSystem", typeof(EventSystem), typeof(StandaloneInputModule));
        var root = GetComponent<Canvas>();
        var joystick = MakeCircle(root.transform, "Movement Joystick", new Vector2(.14f,.19f), new Vector2(150,150), new Color(1,1,1,.16f));
        stick = MakeCircle(joystick.transform, "Stick", new Vector2(.5f,.5f), new Vector2(66,66), new Color(1,1,1,.55f)).GetComponent<RectTransform>();
        MakeButton(root.transform,"FIRE",new Vector2(.88f,.22f),new Vector2(112,112),new Color(.75f,.15f,.12f,.8f));
        MakeButton(root.transform,"JUMP",new Vector2(.88f,.42f),new Vector2(76,76),new Color(.12f,.3f,.55f,.8f));
        MakeButton(root.transform,"AIM",new Vector2(.73f,.15f),new Vector2(72,72),new Color(.15f,.2f,.25f,.75f));
        MakeLabel(root.transform,"LAST SURVIVOR",new Vector2(.5f,.95f),22);
    }

    private GameObject MakeCircle(Transform parent,string name,Vector2 anchor,Vector2 size,Color color)
    {
        var go = new GameObject(name,typeof(RectTransform),typeof(Image));
        go.transform.SetParent(parent,false);
        var rt=go.GetComponent<RectTransform>(); rt.anchorMin=anchor;rt.anchorMax=anchor;rt.pivot=new Vector2(.5f,.5f);rt.sizeDelta=size;
        go.GetComponent<Image>().color=color;
        return go;
    }

    private void MakeButton(Transform parent,string label,Vector2 anchor,Vector2 size,Color color)
    {
        var go=MakeCircle(parent,label,anchor,size,color);
        var b=go.AddComponent<Button>();
        var trigger=go.AddComponent<HoldButton>();
        trigger.Label=label; trigger.Controller=player;
        var textGo=new GameObject("Text",typeof(RectTransform),typeof(Text));
        textGo.transform.SetParent(go.transform,false);
        var t=textGo.GetComponent<Text>();t.text=label;t.alignment=TextAnchor.MiddleCenter;t.color=Color.white;t.font=Resources.GetBuiltinResource<Font>("Arial.ttf");t.fontSize=18;
        var rt=textGo.GetComponent<RectTransform>();rt.anchorMin=Vector2.zero;rt.anchorMax=Vector2.one;rt.offsetMin=Vector2.zero;rt.offsetMax=Vector2.zero;
    }

    private void MakeLabel(Transform parent,string label,Vector2 anchor,int size)
    {
        var go=new GameObject("Title",typeof(RectTransform),typeof(Text));go.transform.SetParent(parent,false);
        var rt=go.GetComponent<RectTransform>();rt.anchorMin=anchor;rt.anchorMax=anchor;rt.sizeDelta=new Vector2(500,60);
        var t=go.GetComponent<Text>();t.text=label;t.alignment=TextAnchor.MiddleCenter;t.color=Color.white;t.font=Resources.GetBuiltinResource<Font>("Arial.ttf");t.fontSize=size;
    }

    private void Update()
    {
        if(player==null) player=Object.FindObjectOfType<MobileSurvivorController>();
        for(int i=0;i<Input.touchCount;i++)
        {
            var touch=Input.GetTouch(i);
            if(touch.phase==TouchPhase.Began)
            {
                if(touch.position.x<Screen.width*.45f && moveFinger==-1){moveFinger=touch.fingerId;stickOrigin=touch.position;}
                else if(touch.position.x>=Screen.width*.45f && lookFinger==-1){lookFinger=touch.fingerId;lookLast=touch.position;}
            }
            if(touch.fingerId==moveFinger)
            {
                Vector2 delta=touch.position-stickOrigin;
                Vector2 v=Vector2.ClampMagnitude(delta/115f,1f);
                if(stick!=null) stick.anchoredPosition=v*42f;
                player?.SetMove(v);
                if(touch.phase==TouchPhase.Ended||touch.phase==TouchPhase.Canceled){moveFinger=-1;player?.SetMove(Vector2.zero);if(stick!=null)stick.anchoredPosition=Vector2.zero;}
            }
            if(touch.fingerId==lookFinger)
            {
                Vector2 delta=touch.position-lookLast;lookLast=touch.position;
                if(touch.phase==TouchPhase.Moved) player?.AddLook(delta);
                if(touch.phase==TouchPhase.Ended||touch.phase==TouchPhase.Canceled)lookFinger=-1;
            }
        }
    }
}

public class HoldButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler
{
    public string Label;
    public MobileSurvivorController Controller;
    public void OnPointerDown(PointerEventData e)
    {
        if(Label=="FIRE") Controller?.SetFire(true);
        if(Label=="JUMP") Controller?.Jump();
    }
    public void OnPointerUp(PointerEventData e)
    {
        if(Label=="FIRE") Controller?.SetFire(false);
    }
}
